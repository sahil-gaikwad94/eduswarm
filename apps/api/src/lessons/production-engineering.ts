import type { TopicLesson } from "../topicLessons.js";

/**
 * Production Engineering — 11 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const productionEngineering: Record<string, TopicLesson> = {
  "web-dev-production-engineering-docker-and-containers": {
    intro: `Imagine shipping a sealed lunchbox instead of loose ingredients: the box already contains the cooked food, the cutlery, and the seasoning packet, so the person who opens it anywhere gets the same meal. A Docker image is that lunchbox for software — application code, runtime, libraries, and defaults sealed into one versioned artifact — and a container is the lunchbox opened and running on a particular machine. If your Node service works on your laptop at 2 p.m. and fails on a server at 3 p.m., the usual cause is not mysterious bad luck; it is unsealed differences: a different Node version, a globally installed tool that never made the box, a missing environment variable, a database that was not ready yet, or a process that bound to the wrong network address. This lesson teaches the image model from first principles: what an image is, what a container adds at runtime, why layer order decides build speed, how multi-stage builds keep toolchains out of production, how Compose wires a local multi-service stack honestly, and how the runtime contract — non-root user, dropped capabilities, readiness checks, and graceful SIGTERM shutdown — keeps a sealed box safe after it leaves your machine.`,
    prereq: `Recall a Node service from Node.js Runtime and a database addressed by a connection string from SQL and PostgreSQL: a long-running process, dependencies declared in package.json and the lockfile, configuration by environment variables, and data that must outlive any one process. The single idea is separation between the sealed application and machine-specific values it reads at startup. If either chapter is missing, return to Node.js Runtime first, then SQL and PostgreSQL, before seeing why images make that separation portable.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| OS processes | Containers are isolated Linux processes (namespaces + cgroups) | Not full virtual machines |
| Layer cache | Each Dockerfile instruction is a cached layer | One changed line invalidates all layers below it |
| Non-root user | Run \`USER node\` in final stage | Never run production apps as root |`,
    foundations: `First, separate three words that beginners merge into one. An image is an immutable template made of stacked filesystem layers plus metadata: default command, working directory, user, labels, and platform. A container is one running instance created from an image; it adds a thin writable layer on top, a process, a network namespace, mounted volumes, environment values, and resource limits.

A registry is the warehouse that stores images by name, tag, and digest; a tag such as node:20 is a mutable label that humans repoint, while a digest such as sha256 followed by hex characters identifies exact content. A container is not a small virtual machine: a virtual machine boots its own guest kernel on virtual hardware, whereas containers on one host share that host kernel and isolate views through namespaces — separate process IDs, network interfaces, mounts, and hostnames — while control groups, called cgroups, account for and cap CPU and memory. The Dockerfile is the recipe text: each instruction such as FROM, WORKDIR, COPY, RUN, ENV, USER, EXPOSE, and CMD or ENTRYPOINT can create a layer, and the build cache reuses a layer when its inputs are unchanged.

Three consequences follow. Source changes should invalidate late, cheap layers, so manifests are copied and dependencies installed before source. Anything copied into any layer — including a secrets file swept in by a broad COPY — is shipped forever in that layer, so the build context is a security boundary guarded by a .dockerignore file.

And because the writable layer is disposable, durable data belongs in a named volume or a managed external service, never in the container filesystem itself.`,
    concepts: [
      {
        title: "Start here: an image is a snapshot, a container is a process",
        body: `Think of the image as a printed recipe card plus a sealed pantry box, and the container as one cook who opened the box and started working. You can start ten containers from one image; each gets its own writable layer, its own process tree, and its own network identity, and none of them automatically share memory or files. That is why the same image can run as the API in staging, as a one-off migration command at deploy time, and as a worker under a different command — the artifact is fixed, the role is chosen at runtime.

It is also why deleting a container discards its writable layer: work written there, such as a generated report or a half-applied upload, vanishes with the cook, not with the pantry. The platform that stops a container normally sends SIGTERM, the polite termination signal, waits a grace period, then force-kills with SIGKILL; a Node process that ignores SIGTERM loses in-flight requests during every routine deploy. The mental correction that prevents most beginner confusion is simple: Docker solves packaging and process isolation; it does not by itself solve scaling, backups, service discovery, migration safety, or zero-downtime releases — those are properties of the platform and application you build around the box.`,
      },
      {
        title: "Why layer order is a speed decision you remake every day",
        body: `Each Dockerfile instruction is hashed against its inputs and its parent layer, so the first changed instruction invalidates itself and everything after it. Copy the entire source tree first and run the dependency install second, and changing one source file forces a full reinstall — on a large dependency tree that can turn a ten-second rebuild into several minutes, repeated all day. Reverse the order and the economics flip: copy only the dependency manifests, install from the lockfile, and only then copy source.

Now a source edit reuses the expensive install layer, and only the manifests changing — a genuinely different dependency set — pays for reinstalling. The same logic governs everything else: put stable declarations early, volatile content late, and keep unrelated changes in separate instructions so their invalidation radius stays small. Engineers feel this in feedback loops long before they feel it in CI bills, but both matter: a slow local build trains people to skip building, and a slow CI build trains people to merge without waiting.

The discipline is not a trick for its own sake; it is making the build graph mirror how often each input actually changes.

\`\`\`widget
{"kind":"deploypipeline","preset":"docker"}
\`\`\`

**Try it.** Compare copying \`package*.json\` before \`npm ci\` + multi-stage builds (4s rebuild, 118 MB image) against \`COPY . .\` first (88s rebuild, 1.14 GB image).`,
      },
      {
        title: "Build once, run minimal: multi-stage images without the toolchain",
        body: `A development image legitimately contains compilers, test runners, dev dependencies, and source maps — and production should inherit none of it. A multi-stage Dockerfile separates the factory from the shopfront: the first stage installs all dependencies including dev ones, compiles TypeScript, and runs whatever build steps the app needs; the final stage starts from a minimal base and copies only the compiled output and production dependencies. The result is smaller and faster to pull, and — more importantly — it removes whole classes of attack surface: no compiler to abuse, often no shell at all in distroless images, and no dev tooling that leaks secrets or internal paths.

Two cautions keep the pattern honest. Stages should share the same operating-system family and C library, because native addons compiled against one libc can fail against another in ways that surface only at startup. And the final stage still needs the production dependency install done properly, usually with the lockfile and a flag that omits dev dependencies, rather than copying the build stage's node_modules wholesale.

Verify the outcome rather than trusting the recipe: image history shows what each layer added, a layer-auditing tool shows the file tree, and a vulnerability scan runs against the final image in CI.`,
      },
      {
        title: "The build context is a security boundary, not a folder you happen to ship",
        body: `Everything in the context directory may be sent to the builder, and anything a COPY instruction sweeps in becomes permanent layer content. The classic accident is copying a local environment file containing real credentials into an image, pushing it to a registry, and discovering weeks later that everyone with pull access can read the secret from the layer history — deleting the file in a later layer does not remove it, because layers are immutable additions. A .dockerignore file is the allowlist mindset applied to builds: exclude version-control data, editor state, locally installed dependencies, build outputs, test fixtures that the production build does not need, and every local secrets file, keeping only an example file with placeholder values in the repository.

Exclusion also buys speed, because a smaller context uploads and hashes faster. Build-time secrets deserve their own channel: modern BuildKit can mount a secret for a single RUN instruction without writing it into any layer, and the rule of thumb is that credentials needed only while building travel that way, while credentials needed while running are injected at runtime. If a token can read the layer tarball, treat it as already public.`,
      },
      {
        title: "Networking inside the box: names, ports, and the localhost trap",
        body: `Inside a container network, services find each other by name: Compose creates a private network where the DNS name of one service resolves to its container, so the API reaches the database at a hostname like postgres on port 5432 without any address bookkeeping. Publishing a port is a separate, deliberate act that maps a host port to a container port for humans and external traffic; database ports are normally not published at all, because the only legitimate callers are the application containers on the private network. The single most common beginner failure is confusing two meanings of localhost: inside a container, localhost is the container itself, so an app bound to localhost is unreachable from the host and from sibling containers.

The app must bind to all interfaces, conventionally written 0.0.0.0, inside its own network namespace. Environment is the other half of the contract: configuration keys are identical in every environment and only their values differ, supplied through environment variables at runtime, so one sealed image promotes unchanged from laptop to staging to production. When a proxy sits in front, trusted-proxy settings must match the real hop count, or forwarded client addresses become spoofable and rate limits lose meaning.`,
      },
      {
        title: "Compose assembles the local world; it is not your production orchestrator",
        body: `Compose describes several services — API, database, cache, worker — in one file with private networking, named volumes, environment files, and healthchecks, so a new engineer clones the repository, copies an example env file, and starts the whole system with one command. Its ordering tools need honesty: depends_on with a health condition waits for a dependency to report healthy before starting the dependent service, which prevents the classic race where the API crashes because PostgreSQL is still initializing; plain depends_on without a condition only waits for container start, not readiness, and remains a common source of flaky first boots. Named volumes persist database data across container recreation, while bind mounts that mirror the host source directory suit hot-reload development and must never reach production images.

Profiles can add optional tool services without starting them by default. The mature use of Compose is parity: CI runs the same file for integration tests against real services rather than mocks, and the Dockerfiles are kept production-shaped so the same images later run under a real platform. Treating Compose itself as the production orchestrator — no rolling replacement, no placement, no secret management worth the name — is the mistake to outgrow deliberately.`,
      },
      {
        title: "Run like an intruder already failed: users, capabilities, limits, and shutdown",
        body: `Assume the application process will one day be compromised, and design so the intruder inherits as little as possible. Run as a named non-root user — the node user in official images, or the nonroot identity in distroless images — because a root process inside a container holds dangerous host-user mappings if isolation ever breaks. Drop Linux capabilities you do not need, mount the root filesystem read-only with a tmpfs scratch area where writes are genuinely required, and never use privileged mode outside disposable experiments.

Cgroups limits are part of the same posture: a memory cap turns a leak into a restart of one container instead of a host-wide outage, and CPU shares keep one noisy service from starving its neighbours. Shutdown completes the contract: use exec-form entrypoints so the Node process is PID 1 and actually receives SIGTERM, stop accepting new requests, drain in-flight work within the grace period, close pools and flush telemetry, and only then exit — workers need the equivalent discipline for jobs already claimed. Scanning the final image for known vulnerabilities, generating a software bill of materials, pinning base images by digest or precise version, and signing promoted artifacts close the supply-chain loop.

> **Common traps.** Baking \`.env\` secrets into \`ENV\` or \`ARG\` during \`docker build\` — secrets stay permanently readable inside the image layer history (\`docker history\`). Inject secrets only at runtime.

**Quick self-check.** Why does placing \`COPY package*.json ./\` and \`RUN npm ci\` BEFORE \`COPY . .\` cut Docker rebuild times by 10×?`,
      },
    ],
    worked: [
      {
        title: "Shrink a bloated image by fixing order, stages, and context",
        body: `The starting image is 1.2 gigabytes: an unpinned latest base, a broad copy of everything, a full install including dev dependencies, root user, and a local secrets file inside the context. The repair proceeds in layer order. First the context shrinks: a .dockerignore excludes installed dependencies, version-control data, test fixtures, build output, and every local env file except the committed example with placeholders.

Next the build splits into stages: copy manifests, install with the lockfile, copy source, compile; then a minimal runtime stage copies only compiled output and a production-only install. Finally the runtime user becomes non-root and the base version is pinned. The image drops to roughly 180 megabytes, carries no shell or compiler, and contains no secret in any layer — verified by inspecting layer history, not by hoping.

Rebuilds after a source edit now reuse the dependency layer. Runnable miniature: const stages1 = ["copy manifests", "install deps", "copy source", "build"]; const firstChanged1 = 2; console.log(stages1.slice(firstChanged1).join(" then ")); const reversedFirst1 = 0; console.log(stages1.slice(reversedFirst1).length);`,
      },
      {
        title: "Stand up API, database, and cache with one honest command",
        body: `The Compose file declares three services: a PostgreSQL database with a named volume and a healthcheck that pings readiness, a Redis cache with its own ping check, and the API built from the production Dockerfile, published on a host port, reading its configuration from a local env file copied from the committed example. The API declares a dependency on both healthy services, so startup waits for real readiness instead of racing container creation. A new engineer clones, copies the example env file, fills placeholder-free local values, and runs the build-and-up command; the stack is serving in about a minute.

The same file then earns a second salary in CI, where integration tests run against the real database and cache instead of hand-rolled fakes, catching migration and serialization bugs that mocks politely hide. Runnable miniature: const state2 = { db: true, cache: true, draining: false, warmed: true }; const ready2 = state2.db && state2.cache && state2.warmed && !state2.draining; console.log(ready2 ? "READY" : "NOT READY"); state2.draining = true; console.log(state2.db && state2.cache && state2.warmed && !state2.draining ? "READY" : "NOT READY");`,
      },
      {
        title: "Diagnose a container that exits instantly with no logs",
        body: `The symptom is an exit code 1 and an empty log tail, which usually means the process died before the logger started or never started at all. The debugging order is mechanical: confirm the container state and exit code, read whatever logs exist, then run the image interactively with a diagnostic entrypoint to inspect the filesystem. Three culprits account for most cases.

The entrypoint binary is missing because a shell-form command wrapped everything in a shell that the minimal runtime image does not contain. A native dependency was compiled against a different C library than the runtime stage provides, so the process crashes on load — rebuilding both stages on the same base family fixes it. Or configuration validation failed silently because a required variable was absent.

The durable fix is to fail loudly: validate the whole configuration schema at startup, print the names of missing keys without printing values, and exit non-zero with that message. Runnable miniature: const required3 = ["DATABASE_URL", "PORT"]; const present3 = { DATABASE_URL: "set-value-placeholder" }; const missing3 = required3.filter((k) => !(k in present3)); console.log(missing3.length ? "missing: " + missing3.join(",") : "config ok");`,
      },
      {
        title: "Make deploys stop hurting: SIGTERM, draining, and two versions at once",
        body: `A rolling deploy replaces containers while traffic flows, so every replacement is a shutdown exercise. The platform sends SIGTERM and grants a grace period; a correct Node process stops accepting new connections, lets in-flight requests finish, tells workers to stop claiming new jobs, closes database pools after draining, and exits inside the grace period. The failures are predictable: shell-form entrypoints leave the real process as a child that never receives the signal, so the platform force-kills it mid-request; handlers that close the server but not the pools leak connections; workers that exit instantly strand claimed jobs until their visibility timeout expires.

A second deploy-time hazard is version skew: the API updates while an old worker still runs, and the two disagree about a job payload shape. The defence is payload versioning plus backward-compatible reads during the overlap window, the same expand-and-contract thinking used for database schemas. Runnable miniature: const inflight4 = [120, 40, 300]; const drained4 = inflight4.filter((ms) => ms <= 500); console.log("drained " + drained4.length + " of " + inflight4.length); const steps4 = ["stop accepting", "drain requests", "close pools", "exit"]; console.log(steps4.join(" then "));`,
      },
      {
        title: "Prove the production image behaves: start, serve, drain, replace",
        body: `Trust in an image should be earned by a checklist run against the built artifact itself, not against the developer laptop. Build the image exactly as CI builds it. Start it with placeholder configuration and confirm the startup log names the validated keys and the bound port.

Exercise one real request end to end against the Compose database. Send SIGTERM and confirm the process logs draining, finishes the in-flight request, and exits with code 0 inside the grace period. Recreate the container and confirm named-volume data survived while writable-layer files did not — proving the team knows which is which.

Scan the final image and fail the pipeline on critical findings. Finally inspect the layer history one more time and confirm no toolchain, no test data, and no secrets file made the trip. Runnable miniature: const results5 = { starts: true, serves: true, drainsOnSigterm: true, volumePersists: true, scanClean: true, layersAudited: true }; const passed5 = Object.values(results5).filter(Boolean).length; console.log(passed5 + " of " + Object.keys(results5).length + " checks passed");`,
      },
    ],
    exam: [
      {
        question: "Practice: why does copying manifests before source change rebuild time so much?",
        answer: `Practice solution: layer caching keys each instruction on its inputs, so the dependency-install layer survives source edits when the manifests are copied and installed first. Reversed order invalidates the install layer on every source change because the COPY of the whole tree precedes it. The rule is to order instructions from least to most volatile.`,
      },
      {
        question: "Practice: a .env file was copied into an image last month. Deleting it from the repo today fixes what?",
        answer: `Practice solution: almost nothing that matters. The secret lives in the immutable layer that was pushed; removing the file in a later layer only hides it in the final filesystem while the layer tarball still contains it. Rotate the credential, rebuild without it under a strict .dockerignore, and treat every copy of the old image as compromised.`,
      },
      {
        question: "Practice: app works in Compose but not when published. Which localhost confusion explains it?",
        answer: `Practice solution: inside the container localhost is the container itself, so binding to localhost listens only on its loopback interface. Publishing a host port forwards to the container network interface, which the app never bound. Bind to 0.0.0.0 inside the container; keep host publishing for the ports humans actually need.`,
      },
      {
        question: "Practice: depends_on was added, yet the API still crashes at boot against the database. Why?",
        answer: `Practice solution: plain depends_on waits for the dependency container to start, not to be ready. PostgreSQL accepts no connections during initialisation. Use a healthcheck plus a condition that waits for healthy, and keep the application retry-with-backoff on first connect as belt and braces.`,
      },
      {
        question: "Practice: why exec-form entrypoint rather than shell form for a Node service?",
        answer: `Practice solution: shell form runs a shell as PID 1 and the Node process as its child, so SIGTERM from the platform reaches the shell, not the app, and shutdown becomes a force-kill. Exec form makes Node PID 1, so it receives SIGTERM directly and can drain requests, close pools, and exit inside the grace period.`,
      },
    ],
    cheat: [
      "Image is the sealed snapshot; container is one running process with a disposable writable layer.",
      "Order layers least-volatile first: manifests, install, then source; cache is content-keyed.",
      "Pin Node and bases by version or digest; never ship latest from a tutorial.",
      "Multi-stage: toolchain and dev deps stay in build; runtime copies artifacts only.",
      ".dockerignore excludes deps, VCS data, build output, and every local env file.",
      "Secrets never enter layers: build secrets for builds, runtime injection for running.",
      "Bind 0.0.0.0 inside containers; services reach each other by Compose DNS names.",
      "Publish only needed ports; databases stay private on the service network.",
      "Health-gated depends_on beats plain depends_on for boot races every time.",
      "Named volumes persist data; writable layers and bind mounts are never durable prod storage.",
      "Non-root user, dropped capabilities, read-only root where practical, cgroup limits on.",
      "Exec-form entrypoint, SIGTERM draining, scan final image, SBOM in CI.",
    ],
    recap: `Docker done well is a packaging discipline with a runtime contract: images are immutable layered snapshots whose order decides cache economics; multi-stage builds keep toolchains and secrets out of production; the build context is guarded like a border; containers bind all interfaces, find each other by name, persist data in volumes, run unprivileged under resource caps, report liveness and readiness separately, and shut down gracefully on SIGTERM; Compose proves the whole stack locally and in CI with the same production-shaped images. The lunchbox metaphor is the whole lesson in one line: seal identical contents once, then open them anywhere with confidence.`,
    code: {
      title: "Multi-stage Node image with cache-friendly order",
      language: "dockerfile",
      code: `FROM node:20.11-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM node:20.11-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]`,
      explanation: `Build stage installs every dependency and compiles. Runtime stage on the same base family installs production dependencies only, copies compiled output, runs as the node user, and starts Node directly in exec form so SIGTERM reaches PID 1.`,
    },
    diagram: {
      title: "From recipe to running process",
      caption: "One sealed image, many containers, roles chosen at runtime.",
      mermaid: `flowchart LR
 S[Source plus lockfile] --> B[Build stage]
 B --> I[Runtime image]
 I --> C1[API container]
 I --> C2[Worker container]`,
    },
  },
  "web-dev-production-engineering-cloud-deployment": {
    intro: `Imagine renting a kitchen instead of building one in your garage: the gas, water, and food-safety inspections are handled by the landlord, and your job is cooking — but the lease terms still decide what you may cook, what happens when the building loses power, and how fast you can move out. Cloud deployment is renting compute, databases, networks, and certificates from someone else's building, and the craft is choosing the right lease for the workload you actually have. A weekend food stall does not need a hotel banquet contract; a hospital kitchen cannot wing food safety.

This lesson maps the option space honestly — managed application platforms, containers almost anywhere, virtual machines, serverless functions, and Kubernetes when a team has truly earned its complexity — then covers the shared skeleton every choice needs: environment parity with per-change previews, managed databases with proven restores, private networking, scoped identity, runtime-injected secrets, and health-gated deploys with a rehearsed way back. The recurring decision rule is boring on purpose: start with the most managed platform that fits the workload, measure where it hurts, and move individual pieces onto deeper primitives only when measurements say so.`,
    prereq: `Recall Docker and Containers, especially the rule that one sealed image promotes unchanged while values arrive by environment variables. The single idea to carry forward is configuration parity: production, staging, and previews differ in values and data, never in code or configuration keys. If container networking, health endpoints, or volume persistence is unfamiliar, return to Docker and Containers first, because every cloud choice in this lesson assumes an artifact that can move between hosts without being rebuilt.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| 12-Factor config | Config via env vars; stateless app instances | Store uploads in S3, state in DB/Redis |
| Health probes | Liveness (is process alive?) vs Readiness (ready for traffic?) | Keep liveness DB-free! |
| Zero-downtime | Start new instance → pass readiness → drain old connections | Handle \`SIGTERM\` |`,
    foundations: `Cloud means on-demand, metered building blocks in someone else's data centres, and the shared-responsibility line decides your workload: the provider patches hypervisors and physical hosts, you still own application code, configuration, identities, data classification, and recovery objectives. Vocabulary first. A region is a geographic cluster of data centres; an availability zone is an isolated set of facilities inside a region with its own power and networking, so one zone can fail without taking the region; failure domains are the units a failure can actually take.

A virtual private cloud, or VPC, is your private network slice: subnets divide it, route tables decide where packets may go, security groups act as stateful per-resource firewalls, and a NAT gateway gives private resources outbound-only internet access. Identity is the second control plane, separate from networking: human users get short-lived sessions through single sign-on, workloads get roles scoped to exactly the buckets, tables, and queues they need. Compute shapes form a ladder of operational burden: virtual machines you patch yourself, container platforms that run your images, managed application platforms that deploy from git, and serverless functions that scale per invocation.

Data services follow the same pattern: managed databases, caches, queues, and object storage where the provider runs backups and failover, while you choose retention, recovery point and recovery time objectives, and prove restores. The domain name system, DNS, maps names to addresses with a time-to-live, the TTL, that controls how long resolvers may cache the answer — a small number that becomes a large lever during migrations.`,
    concepts: [
      {
        title: "Choosing the platform: start from the workload, not the vendor brochure",
        body: `Begin by writing the workload shape in plain numbers: steady traffic or spiky, request-response or long-lived connections, seconds of compute per request or minutes, data gravity near one database or spread across services. A public web app with a conventional request shape fits a managed application platform — git push deploys, automatic TLS certificates, health-gated rollouts, managed Postgres alongside — and the team spends its hours on product instead of patching. A frontend-heavy or Next.js-shaped project fits platforms optimised for previews and edge caching.

Serverless fits genuinely spiky or event-shaped work such as webhook receivers, image hooks, and cron-triggered jobs, provided cold starts and per-invocation connection behaviour are budgeted. Virtual machines and Kubernetes earn their place when you need specific networking, compliance controls, multi-service orchestration, or scale economics that managed tiers cannot reach — and they charge rent in operator hours, on-call burden, and upgrade labour. The honest heuristic is staged: PaaS first, primitives where measurements hurt, containers kept portable so moving between hosts stays a configuration exercise rather than a rewrite.

Choosing Kubernetes for a three-person team because a blog post did is buying a hotel kitchen for a food stall.`,
      },
      {
        title: "Environments that tell the truth: production, staging, and per-change previews",
        body: `An environment is a complete running copy of the system with its own configuration values, and the family must stay small and disciplined. Production serves users. Staging is a production-shaped twin used for migration rehearsals, load tests, and final verification — same image, same configuration keys, only values and data differ.

Preview environments are ephemeral per-change instances, created from the same artifact, seeded with realistic but non-sensitive data, linked from the pull request, and torn down on merge. Parity is enforced by contract, not by memory: a checklist or script diffs the configuration keys between environments and fails when staging drifts, because drift discovered during an incident costs ten times what drift discovered in review costs. Data never flows backward from production into lower environments unanonymised; seeds and anonymised snapshots carry realistic shape without carrying real users.

Feature flags complete the picture by separating deploying code from exposing behaviour, so a preview can even run tomorrow's code behind today's switches. Teams that adopt previews report the same pattern: review cycles shrink because reviewers click a link instead of checking out a branch, integration surprises surface before merge, and releases stop being events strangers attend.

\`\`\`widget
{"kind":"deploypipeline","preset":"rollout"}
\`\`\`

**Try it.** Simulate a Canary deploy and inject a 5xx fault to see how health checks and instant rollbacks protect production users.`,
      },
      {
        title: "Databases and storage: managed, private, pooled, and proven by restores",
        body: `A managed database removes the unglamorous essentials from your plate: automated backups, point-in-time recovery to any minute inside the retention window, failover between zones, and patched minor versions. What it does not remove is your duty to design for it. Keep the database on a private network with no public port; application services reach it over the platform network or VPC, and human access goes through a bastion or proxy with short-lived credentials.

Pool connections ruthlessly: every application instance and every serverless invocation holds connections, Postgres backends are comparatively heavy, and a pooler in transaction mode multiplexes many clients onto a bounded set so concurrency spikes do not exhaust the server. Read replicas offload analytics and reporting reads, provided the team remembers replica lag makes them wrong for read-after-write paths. Files and large blobs belong in object storage with private-by-default buckets and short-lived signed access generated after an authorisation check.

Backups are not a setting but a hypothesis — the only proof is a timed restore drill into an isolated environment, practised quarterly, measuring both recovery point, how much data may be lost, and recovery time, how long service may be down.`,
      },
      {
        title: "Identity, secrets, and the network boundary: three separate locks",
        body: `Cloud breaches rarely begin with a buffer overflow; they begin with an over-privileged key in a log line. The defence is least privilege applied to everyone, including your own automation. Humans authenticate through single sign-on with short-lived sessions and multi-factor proofs, never with a shared root account or a long-lived personal access key copied into a laptop.

Workloads receive roles scoped per service and per environment: the API role may read one bucket prefix, the worker role may enqueue but not read queues it does not own, the deploy role may publish containers but cannot read the secrets those containers will consume at runtime. Secrets themselves live in a manager or platform store and are injected at runtime; the repository carries only an example file with placeholder names and fake values. Certificates follow the managed path: platforms issue and renew TLS automatically, DNS records point names at the service, and redirects force plaintext requests to encrypted ones.

Network privacy and identity are independent layers — a service on a private subnet still needs its role checked, and a well-scoped role still benefits from a network that refuses public reachability. Audit logging on secret access and deployment actions turns both locks into evidence.`,
      },
      {
        title: "Serverless honestly: cold starts, concurrency, and connection multiplication",
        body: `A serverless function is a short-lived handler billed per invocation and per millisecond, scaled by the platform, and killed afterwards. The trade-offs are precise. Cold starts add latency when a fresh container must be created and your code initialised — negligible for a nightly webhook job, painful for a latency-sensitive API at low traffic.

Warm reuse is an optimisation, never storage: module-level state may survive between invocations of the same container and vanish without warning, so durable state belongs outside. Concurrency is both the superpower and the hazard: the platform happily starts hundreds of parallel invocations, and each one may open database connections, multiplying connection pressure exactly when the system is busiest. The countermeasures are a bounded pooler, per-function concurrency caps where the platform offers them, and connection budgets computed in advance — instances times pool size times safety margin must stay below the database ceiling.

Timeouts also mislead: a function timeout stops billing and reporting, but downstream work already started may continue, so idempotent handlers and safe retries remain mandatory. Choose functions for spiky, event-shaped, short work; choose always-on containers for steady, connection-heavy, or long-running work such as WebSockets.`,
      },
      {
        title: "Releasing without drama: health gates, migrations, and the rehearsed way back",
        body: `A deploy is a production change with an audience, so it ships like one: build the artifact once, verify it in staging, then roll it out behind health checks that compare error rates and latency against the pre-deploy baseline. Rolling replacement swaps instances gradually; blue-green keeps a full idle environment ready for an instant traffic switch; canaries expose a small cohort first. Database change rides along through expand-and-contract: add the new column or table compatibly, deploy code that dual-writes or tolerates both shapes, backfill at leisure, and only contract — dropping the old shape — in a later release when nothing reads it.

Code must tolerate the previous schema and the schema must tolerate previous code, because during any rollout both versions run simultaneously. Feature flags give a second brake pedal: ship dark, enable per cohort, kill instantly. Rollback is redeploying the previous artifact, and it stays fast only if migrations were forward-compatible and the previous artifact still exists.

Rehearse the way back quarterly — an unpractised rollback button is a decoration. Post-release, someone watches dashboards for a quarter hour rather than discovering anomalies from user reports.`,
      },
      {
        title: "Infrastructure as code: reviewable buildings, guarded state, no snowflakes",
        body: `Clicking through a console builds infrastructure that exists exactly once, in one person's memory, with no diff to review. Infrastructure as code writes networks, roles, databases, and buckets as versioned declarations that pass through the same review and test gates as application code. The workflow is plan, review, apply: the tool computes the diff against reality, a human reads it, and only then does change happen, with drift detectable by re-planning.

Two hazards deserve respect. The state file records what exists and often contains sensitive values, so it lives in a locked, versioned, encrypted backend with narrow access — never committed as a casual text file. And environments multiply cost silently: three always-on non-production networks with NAT gateways can cost more than the staging application itself, so lower environments should scale down, share deliberately, or exist only on demand.

The mature posture is boring infrastructure: one understandable topology, private data services, scoped roles per environment, backups tested by restore, and every manual console change treated as a defect to be codified or reverted. When an incident asks what changed last Tuesday, the answer should be a pull request, not an archaeology expedition.

> **Common traps.** Making \`/healthz\` (liveness) query PostgreSQL — when the database hiccups for 3 seconds, the orchestrator thinks every healthy app container is dead and triggers a catastrophic restart loop.

**Quick self-check.** What is the difference between a liveness probe and a readiness probe, and which one should check database connectivity?`,
      },
    ],
    worked: [
      {
        title: "Launch a full-stack app on a managed platform in an afternoon",
        body: `The repository is imported into a managed platform that detects the framework, a managed Postgres instance is attached so the connection string is injected automatically, and the schema is applied with the migration tool. A custom domain is added, TLS certificates are issued automatically, and every pull request receives a preview deployment with its own seeded database branch. The first production deploy takes minutes, rollbacks are one click to the previous artifact, and the monthly cost at seed traffic is zero or close to it.

The lesson is not the brand names; it is the default shape — boring managed pieces, previews by construction, secrets injected rather than copied, and no server administered by the team. Runnable miniature: const stagingKeys1 = ["DATABASE_URL", "API_KEY", "FEATURE_X"]; const prodKeys1 = ["DATABASE_URL", "FEATURE_X"]; const missing1 = stagingKeys1.filter((k) => !prodKeys1.includes(k)); console.log("missing in prod: " + missing1.join(","));`,
      },
      {
        title: "Budget database connections before concurrency budgets you",
        body: `The API runs 12 instances, each holding a pool of 20 database connections: 240 connections before workers, admin scripts, and jobs are counted. The database ceiling is 300, and headroom must remain for failover and maintenance. The arithmetic says the fleet is already at the edge; doubling instances for a launch would exhaust the database precisely at peak traffic, presenting as random connection errors that look like application bugs.

The fix is a pooler in transaction mode between clients and database, plus a hard rule that instances times pool size stays under a written budget. Runnable miniature: const replicas2 = 12; const poolPer2 = 20; const dbMax2 = 300; const reserve2 = 50; const used2 = replicas2 * poolPer2; console.log(used2 + " used, headroom " + (dbMax2 - reserve2 - used2));`,
      },
      {
        title: "Cut over hosts with DNS TTL as the safety lever",
        body: `Moving the API to a new platform starts a day before traffic moves: the DNS TTL is lowered to 60 seconds so resolvers release the old answer quickly, the new environment passes the full smoke suite against its direct address, configuration keys are diffed between old and new, and the old environment stays warm. Traffic flips in minutes and any problem flips back the same way, because the rollback is the old DNS answer, not a redeploy. After a quiet week the TTL is raised again and the old environment is decommissioned.

The failure this prevents is the classic cutover outage where a stubborn resolver cache keeps sending users to a retired host for an hour. Runnable miniature: const oldTtl3 = 3600; const newTtl3 = 60; const worstWait3 = Math.max(oldTtl3, newTtl3); console.log("worst stale-answer wait secs: " + worstWait3 + " before, " + newTtl3 + " after lowering");`,
      },
      {
        title: "Size serverless versus always-on with unit arithmetic",
        body: `A webhook receiver expects roughly two million short invocations a month, each touching a queue and a database row. The always-on comparison is three small containers running all month whether traffic arrives or not; the serverless comparison is per-invocation charges plus a pooler that keeps database connections bounded. With only illustrative rates stated in the team budget, the miniature computes both sides so the decision is arithmetic rather than fashion.

The same pattern decides cron jobs, image thumbnail hooks, and chatty notification fan-outs in both directions — steady high traffic usually favours always-on containers, while spiky low-duty-cycle work favours functions. Runnable miniature: const alwaysOn4 = 3 * 730 * 0.04; const perRequest4 = 0.0000002; const invocations4 = 2000000; const serverless4 = invocations4 * perRequest4 + 9; console.log("always-on illustration " + alwaysOn4.toFixed(2)); console.log("serverless illustration " + serverless4.toFixed(2));`,
      },
      {
        title: "Prove recoverability instead of asserting it",
        body: `The team declares a recovery point objective of five minutes and a recovery time objective of thirty minutes for the primary database, then drills it: restore the latest backup plus transaction logs into an isolated network, time the whole procedure including DNS and connection-string changes, run the smoke suite against the restored copy, and record the measured numbers beside the objectives. The first drill fails the time objective because the runbook omitted a certificate renewal step; the runbook is fixed and the second drill passes with margin. That gap between asserted and measured recovery is exactly what drills exist to expose while exposure is free. Runnable miniature: const objectives5 = { rpoMinutes: 5, rtoMinutes: 30 }; const measured5 = { rpoMinutes: 4, rtoMinutes: 47 }; console.log("RPO met: " + (measured5.rpoMinutes <= objectives5.rpoMinutes)); console.log("RTO met: " + (measured5.rtoMinutes <= objectives5.rtoMinutes));`,
      },
    ],
    exam: [
      {
        question: "Practice: when is Kubernetes the wrong first platform choice?",
        answer: `Practice solution: when the team is small, the workload is a conventional web app, and no measured requirement — custom networking, compliance topology, extreme scale economics — forces it. Kubernetes charges rent in operator hours, upgrade labour, and on-call complexity. Start on a managed platform, keep images portable, and adopt orchestration when a specific pain justifies the payroll.`,
      },
      {
        question: "Practice: why must the database never sit on a public port for convenience?",
        answer: `Practice solution: a public database port is reachable by every scanner on the internet, so the only remaining defence is a password — one leak from total loss. Private networking removes reachability entirely, leaving identity checks between application services as the way in. Convenience during development is bought with exposure during production.`,
      },
      {
        question: "Practice: a serverless API melts the database at peak. What multiplied?",
        answer: `Practice solution: connections. Hundreds of concurrent invocations each opened database connections, exhausting the server ceiling at the busiest moment. Bound it with a pooler in transaction mode, per-function concurrency caps, and a written budget of instances times pool size against the database maximum.`,
      },
      {
        question: "Practice: what does lowering DNS TTL before cutover actually buy?",
        answer: `Practice solution: a shorter worst-case wait for resolvers to forget the old address. With a one-hour TTL, caches can keep sending users to the retired host long after the flip; at 60 seconds the flip converges in about a minute and rollback becomes a DNS change rather than an archaeology dig. Lower it early, raise it after the new host proves itself.`,
      },
      {
        question: "Practice: why is a tested restore worth more than a backup setting?",
        answer: `Practice solution: backup jobs fail silently in creative ways — wrong retention, missing permissions, untested log chains. Only a timed restore into an isolated environment proves the recovery point and recovery time objectives are real. The drill measures both numbers and exposes missing steps while fixing them is still free.`,
      },
    ],
    cheat: [
      "Workload first, vendor second: steady containers, spiky functions, boring managed defaults.",
      "PaaS until measured pain; keep images portable so hosts stay swappable.",
      "Environments are config parity, not snowflakes; diff keys automatically.",
      "Preview per pull request with seeded data; staging for rehearsals and load.",
      "Managed database, private network, no public ports, human access via proxy.",
      "Pooler in transaction mode; instances times pool stays under a written budget.",
      "Backups proven by timed restores; replicas are availability, never backups.",
      "SSO humans, scoped workload roles, secrets injected at runtime only.",
      "Lower DNS TTL before cutover; rollback is the previous artifact or DNS flip.",
      "Migrations expand-contract; code tolerates old schema during rollouts.",
      "Serverless warm state is cache, never storage; cap concurrency deliberately.",
      "IaC with plan-review-apply; state file locked, encrypted, and access-scoped.",
    ],
    recap: `Cloud deployment is choosing boring managed buildings and then proving the lease terms: workload shape picks the compute model, regions and zones bound failures, private networks and scoped identities lock separate doors, managed data services come with pooled connections and restore drills measured against recovery objectives, previews make every change real before merge, and health-gated rollouts with forward-compatible migrations keep the way back short. The food-stall lesson generalises: rent the smallest kitchen that fits tonight's menu, and spend your creativity on the cooking.`,
    code: {
      title: "Managed platform service sketch with health gate",
      language: "yaml",
      code: `services:
  - type: web
    name: api
    runtime: docker
    plan: standard
    healthCheckPath: /health/ready
    envVars:
      - key: DATABASE_URL
        fromDatabase:
          name: primary-db
          property: connectionString
      - key: NODE_ENV
        value: production`,
      explanation: `The health path gates zero-downtime replacement, the database address is sourced from the managed instance instead of a copied secret, and production values arrive by injection so the same artifact runs in every environment.`,
    },
    diagram: {
      title: "Request path through a boring production topology",
      caption: "Edge first, private data behind scoped identity.",
      mermaid: `flowchart LR
 U[User] --> CDN[CDN and WAF]
 CDN --> LB[Load balancer]
 LB --> API[API containers]
 API --> DB[(Managed database)]
 API --> Q[Queue]`,
    },
  },
  "web-dev-production-engineering-ci-cd-and-release-engineering": {
    intro: `Imagine a bakery where every loaf is tasted before it leaves, labelled with the batch and oven time, and stamped with instructions for pulling it from shelves if customers complain. That tasting, labelling, and recall stamp is CI/CD — continuous integration and delivery — applied to software releases. CI proves every change: it compiles, lints, type-checks, tests, and packages the exact artifact that will run.

CD promotes that artifact through staging into production behind gates, watches it like a hawk for a while, and can pull it back in minutes. The subject of this lesson is making that conveyor boring: trunk-based development with small merges, pipelines that finish in minutes rather than meetings, artifacts built once and promoted everywhere, expand-and-contract migrations that tolerate two versions at once, canaries and feature flags that contain blast radius, and rollbacks rehearsed until they are muscle memory. A release is a production change with an audience; procedure, not bravery, is what gets it there and back safely.`,
    prereq: `Recall Docker and Containers for immutable artifacts and Cloud Deployment for environments and health gates. The single idea is promotion: the identical artifact proves itself in staging and then moves to production, while database change stays compatible with both code versions during rollout. Data Migration Strategies in Data and Persistence supplies the schema side. If digests, expand-and-contract ordering, or readiness checks are unfamiliar, revisit Docker and Containers and CI concepts here before pipeline anatomy, because this lesson automates that promotion contract.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| CI gates | Typecheck + lint + unit/integration tests + build on every PR | Fail fast in < 5 minutes |
| Build once | Promote the exact immutable artifact/image across staging → prod | Never rebuild per env |
| Migrations | Run backward-compatible migrations before app rollout | Review Expand-Contract |`,
    foundations: `Vocabulary first, because three phrases hide different promises. Continuous integration means every change is merged to the main line frequently and proven by an automated pipeline: install exactly from the lockfile, lint, type-check, unit and integration tests, build, and archive the artifact. Continuous delivery means that proven artifact can reach production at any time, with a human approval gate as the final step.

Continuous deployment removes even that gate: green pipeline means production, intended for teams with very high confidence and very small changes. Deployment is moving bits onto servers; release is exposing behaviour to users, and feature flags separate the two — code deploys dark and activates per cohort when ready. An artifact is the built output identified by content: a container image digest, a build hash, or a versioned bundle, recorded in a release manifest with the commit, test evidence, and builder identity.

Promotion means the identical artifact moves staging to production; rebuilding per environment proves nothing about the bits that actually run. Release strategies graduate exposure: rolling replacement swaps instances gradually behind health checks, blue-green keeps a complete idle environment for an instant switch, and canary sends a small traffic percentage first while error rate and latency are compared against baseline. Migrations obey expand-and-contract because rolling deploys run old and new code together: expand the schema compatibly, deploy tolerant code, backfill, then contract later.

The pipeline itself is privileged software with credentials, so least-privilege permissions, pinned actions, and short-lived cloud identity through OIDC are part of the foundations, not garnish.`,
    concepts: [
      {
        title: "Start here: green CI is evidence about a build, not a promise about production",
        body: `A passing pipeline proves the artifact compiles, satisfies the linter and type checker, and passes the tests the team wrote, in an environment resembling production. It does not prove the configuration values exist, the database migration is compatible, the feature flag is set sanely, or a downstream dependency is healthy tonight. Experienced teams therefore treat CI output as one exhibit among several: staging smoke tests against the real artifact, production canary signals after exposure, and a manifest that ties commit, artifact digest, test run, and approver together.

The failure mode this prevents has a name every on-call engineer recognises — the deploy was green, the service was down — usually caused by treating the pipeline as a truth machine instead of a evidence machine. Manual steps survive in pipelines the same way manual steps survive anywhere: somebody copies a value by eye at deploy time, so configuration becomes code-reviewed files and injected secrets, and every manual action either becomes automation or gets a checklist with a second pair of eyes. The conveyor metaphor holds all the way down: tastings catch spoiled batches, labels make recalls possible, and nobody describes the bakery as brave for shipping bread.`,
      },
      {
        title: "Pipeline anatomy that respects developers: fast, parallel, cached, honest",
        body: `A pull request pipeline has one job: answer whether this change is safe to merge, quickly enough that nobody merges blind. The order is economics: cheap failures first — lint and type-check before tests, unit tests before integration, integration against real service containers in parallel where independent, end-to-end shards only on the merge path if they are slow. Caching is keyed on the lockfile hash for dependencies and on build inputs for compiled outputs; concurrency groups cancel superseded runs on the same branch so the queue never holds stale work.

The speed budget that protects honesty is around ten minutes wall-clock for a typical web pipeline; beyond that, people stop waiting and the gate becomes theatre. Flaky tests get quarantined with an owner and a deadline, never blessed by retry-until-green policy, because a pipeline that cries wolf trains the organisation to ignore red. Branch protection makes green CI a merge requirement rather than a suggestion.

Finally, the pipeline is a product with users: duration, queue time, flake rate, and cost are reviewed weekly, and improving the pipeline competes for roadmap attention like any other engineering debt — because every minute it wastes is multiplied by every developer, every day.

\`\`\`widget
{"kind":"deploypipeline","preset":"rollout"}
\`\`\`

**Try it.** Slide Canary traffic from 10% → 100% and practice injecting a 5xx spike to verify automated rollback gates.`,
      },
      {
        title: "Build once, promote everywhere: artifacts, digests, and the release manifest",
        body: `The single most consequential release-engineering habit is building the artifact exactly once. Rebuilding for staging and again for production introduces nondeterminism — dependency resolution, timestamps, compiler differences — so staging evidence describes bits that will never run before users. Instead, CI builds the image or bundle, records its digest (sha256 followed by hex, the content address), tags it with the commit, and stores it immutably; staging deploys by digest, production promotes the same digest, and rollback redeploys the previous digest.

The release manifest attached to that digest records source commit, builder identity, test evidence links, a software bill of materials listing included packages, and the approver where a gate exists. Tags alone do not provide this integrity because tags are mutable labels a registry allows repointing; digests do not move. Signing artifacts and verifying signatures at deploy time extend the chain to hostile registries and compromised runners.

When an incident asks what ran at 14:02, the manifest answers in one lookup: which commit, which digest, which tests, whose approval, and what the previous digest was — the difference between a five-minute rollback decision and a two-hour reconstruction.`,
      },
      {
        title: "The pipeline is privileged software: permissions, pins, and short-lived identity",
        body: `A CI runner executes code from pull requests, so the pipeline needs a threat model of its own. Permissions default to read-only repository contents, with wider rights granted per job only where needed — a deploy job that publishes packages does not also need authority to close issues. Actions and reusable workflows are pinned to immutable commit references rather than floating tags, because a retagged third-party action silently becomes new code running with your token; upgrades then arrive as reviewed pull requests.

Secrets are never exposed to code from untrusted forks: workflows triggered by contributor pull requests run with no repository secrets and read-only tokens, while secret-bearing jobs require trusted triggers or environment protection rules. Script injection through workflow context — interpolating event text directly into shell steps — is the pipeline's own injection bug, avoided by passing values through environment variables. Cloud credentials follow the same least-privilege logic with short-lived identity federation: the runner exchanges its platform identity for temporary cloud credentials scoped to one role and minutes of lifetime, instead of nursing a long-lived access key in a vault.

A compromised runner then yields a narrow, expiring foothold rather than the estate.`,
      },
      {
        title: "Migrations and mixed versions: expand, migrate, contract — in that order",
        body: `During any rolling or canary deploy, old and new code run side by side, so the schema is a compatibility contract between versions. Expand-and-contract honours it in phases. First expand: add the new column, table, or index in a form old code ignores, using concurrent index builds where the database requires them.

Then deploy new code that reads both shapes and dual-writes, or tolerates either value while reading. Backfill historical rows in batches as a background workload, throttled so it cannot starve live traffic. Only after every running version understands the new shape does contract drop the old column or constraint, in a later release.

Destructive shortcuts — renaming in place, dropping a column the old fleet still selects — produce the classic rolling-deploy outage where half the instances error on every request. Exactly one migration runner executes schema changes per deploy, with advisory locking so replicas never race each other, and jobs and queues obey the same rule: version message payloads, let consumers tolerate the previous shape, and sequence worker deploys so an old worker never chokes on a new payload. Rollback then stays honest: application rollback reverses code, and forward-compatible migrations mean it does not need to reverse schema.`,
      },
      {
        title: "Graduated exposure: rolling, blue-green, canary, and flags as brake pedals",
        body: `Choose exposure strategy by blast radius. Rolling replacement is the default: instances swap gradually behind health checks, and rollback is redeploying the previous artifact onto swapped instances. Blue-green pays double infrastructure briefly to buy an instant switch: deploy fully to the idle environment, smoke-test it there, flip traffic one hundred percent, and keep the old environment warm as the rollback target.

Canary spends complexity for containment: route one to five percent of traffic to the new version, compare error rate, latency, and business conversion against baseline with automatic promotion or rollback thresholds, then ramp. Feature flags are the orthogonal brake: code deploys merged but dark, activation happens per user cohort, percentage, or internal list, and killing a misbehaving feature is a config change measured in seconds rather than a redeploy. Combining canary traffic with a flag cohort lets an incident be stopped at the exact affected slice.

Every strategy shares preconditions: health endpoints that reflect real readiness, dashboards annotated with deploy markers, and alerts wired to automatic rollback triggers. Flag hygiene closes the loop — flags expire within a couple of releases, owned and deleted, because stale flags tangle code paths nobody dares remove.`,
      },
      {
        title: "Rollback as a rehearsed capability, not a hopeful button",
        body: `A rollback nobody has practised is a rumour. The mechanics are deliberately dull: the previous artifact digest is retained, a workflow dispatch or one command redeploys it, health gates confirm recovery, and traffic returns — target under five minutes for a typical service. Automatic triggers shortcut human hesitation: burn-rate alerts on error budget, sustained 5xx elevation, or latency regression beyond agreed thresholds invoke rollback while a human is still being paged.

The decision policy is written before it is needed: in a SEV1 the on-call engineer is pre-authorised to roll back without seeking permission, because debating at minute ten of an outage spends user trust. Two honest limits keep the plan credible. Rollback does not reverse a destructive schema change, a sent external email, or a processed payment — which is why migrations are forward-compatible and side effects are idempotent.

And sometimes the forward fix is faster than the rollback if the fault is configuration; the runbook lists both paths with their triggers. The final ingredient is evidence: post-release watching for fifteen to thirty minutes, deploy annotations on graphs, and a release bot posting outcome — quiet releases become visible normality, loud ones become data.

> **Common traps.** Rebuilding from \`main\` separately for staging and production — a floating dependency update between the two builds means you are deploying code you never tested in staging.

**Quick self-check.** Why should your CI/CD pipeline build ONE immutable Docker image SHA and promote that exact digest from staging to production?`,
      },
    ],
    worked: [
      {
        title: "Design a ten-minute pull-request pipeline",
        body: `The pipeline runs lint and type-check first because they fail in seconds, unit tests in parallel because they need no infrastructure, and integration tests against real database and cache service containers because mocks hide the interesting bugs. Durations are logged per stage; caching keyed on the lockfile makes installs seconds; a concurrency group cancels the superseded run when a developer pushes again. The merge path adds the build, which uploads the immutable artifact and its manifest, then end-to-end shards, then a staging deploy with smoke tests.

Branch protection requires the whole set green. When the pipeline creeps past ten minutes, stage timelines name the offender — usually a test that grew into an integration suite — and it is split or parallelised rather than endured. Runnable miniature: const durations1 = [40, 95, 180, 60]; const totalSeconds1 = durations1.reduce((a, b) => a + b, 0); console.log("serial total secs: " + totalSeconds1); console.log("parallel estimate secs: " + Math.max(...durations1));`,
      },
      {
        title: "Ship a risky pricing change behind flag and canary",
        body: `The pricing rewrite merges with its flag off and deploys dark. Internal users enable it, then a two-percent cohort selected by hashing user identifiers, while a one-percent traffic canary watches error rates. Forty-eight hours in, the cohort dashboard shows a rounding anomaly on one currency conversion; the flag is killed, the affected slice falls back instantly, and no rollback is needed because only the feature moved.

The fix ships, the canary ramps five, twenty-five, then one hundred percent over a week, and the flag is deleted within two releases under a hygiene task. Runnable miniature: function hash2(s) { let h = 5381; for (const ch of s) { h = ((h * 33) + ch.charCodeAt(0)) >>> 0; } return h; } const cohort2 = hash2("user-42") % 100; console.log("cohort bucket: " + cohort2); console.log("in 2 percent canary: " + (cohort2 < 2));`,
      },
      {
        title: "Expand a schema while the old fleet still runs",
        body: `The orders table needs amounts stored as integer minor units. Phase one adds the new column nullable: old code ignores it. Phase two deploys code that writes both representations and reads the new one when present. Phase three backfills in throttled batches, verifying row counts as it goes.

Phase four, a release later, makes the new column required and drops the float column — safe because no running version reads it anymore. If phase two misbehaves, rollback is a pure code redeploy: the schema expansion is harmless to the old code. Runnable miniature: const oldCols3 = ["id", "total"]; const newCols3 = ["id", "total", "total_minor"]; console.log("old code still finds total: " + newCols3.includes("total")); console.log("new column added: " + newCols3.includes("total_minor"));`,
      },
      {
        title: "Auto-rollback on burn, with a human already paged",
        body: `Fourteen minutes after a deploy, the error-rate burn alert fires: observed errors are running at several times the budget rate. The pipeline compares canary and baseline error ratios against pre-agreed thresholds and, crossing them, halts promotion and redeploys the previous digest while paging the on-call engineer with the manifest link attached. Service recovers before the first human reads the page; the human's job becomes verifying recovery and writing the timeline rather than heroically dragging the release back by hand.

Threshold tuning matters: too twitchy and rollbacks fire on ordinary spikes and train distrust, too sleepy and users absorb the damage anyway. Runnable miniature: function shouldRollback4(errorRate, baseline) { return errorRate > Math.max(baseline * 3, baseline + 0.02); } console.log(shouldRollback4(0.09, 0.01)); console.log(shouldRollback4(0.015, 0.01));`,
      },
      {
        title: "Write the release manifest that answers 3 a.m. questions",
        body: `Every promoted artifact carries a manifest: source commit, image digest, builder and workflow run, test evidence links, software bill of materials location, approver where gated, and the previous digest for rollback. During an incident this one document converts archaeology into lookup — what ran, what was proven, who approved, and what to redeploy. The manifest is generated by the pipeline, never hand-edited, stored beside the artifact, and referenced by the release bot announcement. Runnable miniature: const manifest5 = { sha: "abc1234", digest: "sha256:placeholderdigest", previous: "sha256:priordigest", tests: "green" }; console.log(manifest5.sha + " " + manifest5.digest); console.log("rollback target: " + manifest5.previous);`,
      },
    ],
    exam: [
      {
        question: "Practice: why promote one artifact instead of rebuilding per environment?",
        answer: `Practice solution: rebuilds are nondeterministic across dependencies, timestamps, and toolchains, so staging would prove bits that production never runs. Building once and promoting the identical digest makes staging evidence transferable and rollback a redeploy of a known artifact. Provenance also attaches to one immutable identity instead of three similar ones.`,
      },
      {
        question: "Practice: a contributor pull request workflow needs a deploy secret. What is wrong?",
        answer: `Practice solution: PR-triggered workflows execute contributor code, so any secret available there is available to that code — an exfiltration path by design. Fork PRs must run secret-free with read-only tokens; secret-bearing jobs belong on trusted triggers, protected environments, or merge-to-main paths with narrow, short-lived credentials.`,
      },
      {
        question: "Practice: why does expand-contract forbid dropping a column in the same deploy?",
        answer: `Practice solution: during rolling exposure, old instances still run and still select the column; dropping it turns every one of their requests into an error. Expansion first, tolerant code second, backfill third, contraction in a later release — the order is what keeps two versions coexistable.`,
      },
      {
        question: "Practice: flaky tests pass on retry. Team policy says retry twice in CI. Verdict?",
        answer: `Practice solution: reject it. Retry-until-green masks real product bugs, trains developers to ignore red, and destroys the invariant that green means safe. Quarantine the flake with an owner and deadline, or fix or delete it; the pipeline signal is the product. Retries at the infrastructure level for known-transient setup are a different, narrow exception.`,
      },
      {
        question: "Practice: when is blue-green preferable to canary despite double cost?",
        answer: `Practice solution: when the change is high-risk but homogeneous — an incompatible protocol, a storage engine swap, a framework major version — and an instant full rollback matters more than gradual exposure data. Canary shines when traffic slices are meaningful and behaviour differences are measurable; blue-green shines when the whole environment must change at once and switch back in one motion.`,
      },
    ],
    cheat: [
      "CI proves, CD promotes; delivery keeps a human gate, deployment removes it.",
      "Cheap checks first, parallel where independent, cache keyed on lockfile.",
      "Ten-minute pipeline budget; flaky tests quarantined with owners, never retried green.",
      "Build once by digest, promote everywhere; tags move, digests do not.",
      "Manifest per release: commit, digest, tests, SBOM, approver, previous digest.",
      "Pipeline least privilege: read-only defaults, SHA-pinned actions, OIDC short-lived creds.",
      "No secrets in PR-triggered workflows; environment gates for production jobs.",
      "Migrations expand-contract; one runner; payload versions tolerated by workers.",
      "Rolling default, blue-green for instant switch, canary for contained exposure.",
      "Flags decouple deploy from release; expire flags within two releases.",
      "Rollback is previous-digest redeploy, pre-authorised in SEV1, rehearsed quarterly.",
      "Post-release watch with deploy markers; burn-rate triggers automate the brake.",
    ],
    recap: `Release engineering turns shipping into a non-event: pipelines prove changes fast and honestly, artifacts are built once under digests with manifests, the pipeline itself runs least-privilege with short-lived identity, migrations tolerate mixed versions through expand-and-contract, exposure graduates through rollback-ready strategies plus flags, and rollback is a rehearsed redeploy rather than a hope. The bakery rule covers it: taste every loaf, label every batch, and pull shelves in minutes when the tasting was wrong.`,
    code: {
      title: "GitHub Actions test job with least privilege and caching",
      language: "yaml",
      code: `name: ci
on:
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4
      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d682002 # v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run lint && npm run typecheck && npm test && npm run build`,
      explanation: `Read-only token, pinned action commits, lockfile caching, and deterministic command order. Add a per-branch concurrency group in real workflows so superseded runs cancel instead of queueing.`,
    },
    diagram: {
      title: "Prove, package, promote, verify",
      caption: "One artifact flows through gates; evidence flows back.",
      mermaid: `flowchart LR
 PR[Pull request] --> CI[CI checks]
 CI --> B[Build artifact by digest]
 B --> S[Staging smoke]
 S --> G[Approval gate]
 G --> P[Production canary]
 P --> W[Watch and verify]`,
    },
  },
  "web-dev-production-engineering-observability-and-reliability": {
    intro: `Imagine flying a plane whose instruments only report crashes. Every pilot would say the same thing: by the time the alarm screams, the useful information is gone. Observability is the instrument panel for software — structured logs that record what happened, metrics that summarise behaviour over time, and traces that follow one request across every service it touched — wired to service-level objectives that convert user pain into numbers a team can budget against.

This lesson builds that panel honestly. Logs answer what happened with queryable fields and request identifiers, after redacting secrets at the source. Metrics answer how much and how fast, using the golden signals of latency, traffic, errors, and saturation, summarised as RED for services and USE for resources.

Traces answer where time went inside one request, propagating context across HTTP calls, queues, and workers. Around the signals sit the operating rules: cardinality discipline so metrics stay affordable, sampling that preserves errors and slow requests, SLOs with burn-rate alerts that page on user impact rather than noise, and pipelines whose failure must never cascade into the application. Instrument first, debug with evidence, and let the panel — not folklore — say what broke.`,
    prereq: `Recall Cloud Deployment for health endpoints, environments, and managed services, and CI CD and Release Engineering for promotion and rollback triggers. The single idea is that a service must describe its own behaviour before anyone can judge user symptoms from the outside. If liveness versus readiness, request-scoped identifiers, or percentile latency is unfamiliar, return to CI CD and Release Engineering and the opening of this module, because logs, metrics, and traces here build directly on those signals.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| 3 pillars | Structured Logs · RED Metrics · Distributed Traces | Correlate with \`trace_id\` |
| SLI / SLO / SLA | SLI = metric; SLO = internal target; SLA = legal contract | SLOs drive error budgets |
| Alert hygiene | Page on user-facing symptoms (error burn), not CPU spikes | Prevent alert fatigue |`,
    foundations: `Three signal types, three different questions. A log is a timestamped, structured event: JSON fields such as timestamp, level, service, environment, request identifier, route, status, and duration, written to standard output and collected centrally; levels carry operational meaning — debug for development detail, info for normal milestones, warn for recoverable anomalies, error for failures needing attention. A metric is a numeric measurement maintained over time in one of three shapes: a counter that only increases, such as requests served; a gauge that rises and falls, such as queue depth or pool utilisation; and a histogram that counts observations into latency buckets so percentiles can be computed.

A trace is the causal timeline of one operation: spans for each hop — gateway, auth service, database query, cache lookup, render — linked by a trace identifier propagated in headers such as traceparent, with span events for exceptions. Monitoring watches known questions and thresholds; observability equips the team to answer new questions during incidents neither anticipated. The service-level vocabulary turns signals into contracts: a service-level indicator, SLI, is a measured ratio such as good events over eligible events; a service-level objective, SLO, is the target ratio over a window, say 99.9 percent successful requests over thirty days; the error budget is the allowed remainder, 0.1 percent, spent by incidents and risk alike.

Health probes split by purpose: liveness asks whether the process should restart, readiness asks whether it may receive traffic, and startup covers slow boots. Every signal is personal-data-bearing until proven otherwise, so redaction and retention belong to the signal design, not to a later cleanup.`,
    concepts: [
      {
        title: "Start here: three questions need three different instruments",
        body: `During an incident the team asks three questions in sequence. What is users experiencing right now — that is a metric, error rate and latency by route, because it summarises the fleet. What happened on this specific request — that is a log line found by its request identifier, because it preserves the exact event.

Where did the time go inside that request — that is a trace, because it orders the hops and prices each one. Teams that own only one signal answer every question with the wrong tool: dashboards without traces locate the slow route but not the slow query; logs without metrics reconstruct history at regex speed; traces without logs lose the application-level error text. The correlation identifiers are the stitching: the request identifier travels through logs, the trace identifier travels through spans and can be emitted into log fields, and one click from an alert graph lands on representative traces and then on the matching log lines.

OpenTelemetry is the standard plumbing that generates all three from one instrumentation pass. The discipline is designing the stitching at instrumentation time; retrofitting correlation during an incident is when three in the morning eats the evidence.`,
      },
      {
        title: "Logs you can interrogate: structured, redacted, and levelled with intent",
        body: `A structured JSON log turns millions of lines into a database: filter by route, status, tenant, or request identifier in seconds instead of grepping text. The fields that earn their keep are timestamp in UTC, level, service and environment, request identifier, route, status code, duration, and a small set of business identifiers such as order or invoice id, plus the error name and message on failures. Log events, not whole objects: dumping a request body or a database row grows cost, leaks personal data, and buries the signal; log the event name and the fields the investigation will need.

Redaction happens at the logger — paths for authorization headers, cookies, password and token fields are replaced before anything leaves the process — because a secret written to the log pipeline is a secret distributed to every retention tier. Sampling protects the budget on hot paths: health checks and routine successes may be sampled or dropped, errors and slow requests are kept at one hundred percent. Retention tiers by value follow: hot searchable storage for days that matter during incidents, colder archives after.

The payoff is stated in incident minutes: one query reconstructs the story of a failing checkout across services.

\`\`\`widget
{"kind":"observability","preset":"slo"}
\`\`\`

**Try it.** Compare 99.9% (43.2 min) vs 99.99% (4.3 min) monthly error budgets and drag the incident downtime slider to see when to freeze feature launches.`,
      },
      {
        title: "Metrics with meaning: golden signals, RED, USE, and cardinality discipline",
        body: `For request-driven services the RED method covers the surface: rate of requests, errors split into client and server causes, and duration histograms per route. For every resource the USE method applies: utilisation, saturation, and errors — CPU, memory, connection pools, disk queues, event-loop lag, queue depth. The four golden signals — latency, traffic, errors, saturation — are the same idea at dashboard altitude, and a good service page shows RED, the saturating resources, and one business number such as checkouts per minute on a single screen.

Percentiles discipline the reading: p50 is the typical experience, p95 the bad-ish tail most users meet daily, p99 the suffering minority that generates support tickets, and averages hide all three by blending fast successes with catastrophic ones. The budget killer is cardinality: every unique label value multiplies stored series, so a metric labelled by user identifier explodes into millions of series nobody can afford to keep. Route templates, status classes, and region names are safe labels; user ids, order ids, and raw URLs belong in logs and traces, where high-detail identifiers are priced per event instead of per series.

Dashboards per service stay current or they lie at 3 a.m.; stale panels are deleted, not trusted.`,
      },
      {
        title: "Traces that assign blame precisely: spans, propagation, and sampling",
        body: `A trace is a waterfall: the gateway span contains the auth span, the database span, and the render span, each priced in milliseconds, so a two-second request decomposes into the exact hop that spent it. Auto-instrumentation for HTTP clients, frameworks, databases, and caches gets most spans with little code, provided the instrumentation bootstrap runs before application imports patch those libraries. Context propagation carries the trace identifier across service boundaries in headers and across queues inside message attributes — a job consumed ten minutes later still joins its originating request — and propagation is plumbing, never authentication: a valid trace header proves nothing about who sent it.

Manual business spans mark the operations auto-instrumentation cannot see, such as a pricing calculation or a provider call, with attributes kept bounded: route template, tenant class, result category, never email addresses or full payloads. Sampling decides what gets stored. Head sampling chooses at request start and is cheap but blind; tail sampling decides after the trace completes, so the policy can keep all errors and slow traces while sampling routine successes — the practical policy for most services.

The waterfall then converts arguments into arithmetic: this query, this span, this many milliseconds, this often.`,
      },
      {
        title: "SLOs and error budgets: reliability as a negotiated budget, not a vibe",
        body: `An SLO begins with user outcomes, not process health: of eligible requests, what fraction succeeded, and what fraction completed under the latency bound, measured over the window. Eligibility rules are part of the definition — client-caused 4xx responses usually do not count against availability, malformed unauthenticated probes neither — because a denominator nobody agreed on settles nothing. The error budget is the unspent remainder: 99.9 percent over thirty days permits roughly forty-three minutes of full-outage equivalent, or its request-ratio equivalent spread across the month.

Burn rate compares current error ratio to the budget rate; alerting on burn — fast burn paged within minutes, slow burn ticketed within days — pages when failure threatens the objective at a pace that matters, instead of twitching at every blip. Policy gives the budget teeth: healthy budget means normal release cadence, burning budget freezes risky deploys and funds reliability work, exhausted budget stops feature launches until recovery. The monthly SLI review is the social contract made visible: velocity and stability stop arguing from anecdotes because both sides read the same burn graph.

Defining SLIs from health endpoints alone is the classic cheat — a process can answer pings while every checkout fails.`,
      },
      {
        title: "Alerting on symptoms with runbooks attached, page-worthy or silent",
        body: `Every page is an interruption purchased with trust, so alerts are classified by consequence. Page-worthy alerts fire on user-impacting symptoms: multi-window burn-rate thresholds, error ratios on critical routes, queue backlogs that threaten deadlines, saturation approaching collapse. Ticket alerts cover slow burns and capacity trends with business-hours urgency.

Dashboards and diagnostics stay silent until a human or a symptom alert asks questions. Each paging alert links a runbook that survives 3 a.m.: what the alert means, the first three diagnostic commands or queries, the mitigation levers in order — rollback, flag kill, scale, failover — and the escalation path with names. Noise is tuned ruthlessly in a monthly review; every non-actionable page deletes a little of the response the next real page will need.

On-call rotations carry comp time, handoffs, and a secondary so nobody carries the pager alone, and game days rehearse the handoffs by injecting failures in staging or controlled production slices. The post-incident review then grades the alerting itself: detection time, acknowledgement time, and whether the page carried enough context to act on the first try.`,
      },
      {
        title: "Telemetry must never become the outage: pipeline safety and privacy",
        body: `Instrumentation is a guest in the process and must behave like one. Exporters batch and retry with bounds, drop telemetry under memory pressure rather than blocking request handling, and fail open: a dead collector degrades visibility, never availability. The bootstrap cost is paid once at startup, workers and cron jobs get spans and logs too — tracing only the API while jobs embed the failures is a classic blind spot — and the collector pipeline is itself monitored, because silent telemetry loss presents exactly like a healthy system.

Privacy is a design input, not a filter bolted on later: classify fields as personal or not, minimise at the source by logging identifiers instead of content, apply collector-side redaction as the second layer, and set retention and access controls per signal class, with error telemetry retained longest because it is the evidence incidents need. Trace attributes follow the same rule, truncated statements and hashed identifiers instead of raw values. The operational test is simple: kill the collector during a load test and confirm the application neither slows nor errors; then audit a greppable sample of logs for tokens, emails, and card-shaped strings and confirm the sample is boring.

> **Common traps.** Paging on-call engineers at 3 AM whenever CPU hits 80% even though p95 latency and error rate are completely green — alert fatigue trains teams to ignore real outages.

**Quick self-check.** How many minutes of downtime per 30-day month does a 99.9% SLO allow versus a 99.99% SLO?`,
      },
    ],
    worked: [
      {
        title: "Redact at the logger before the secret travels",
        body: `The request log builder receives raw fields including credentials that must never leave the process. The fix allowlists the fields an investigation needs and replaces sensitive values at construction time, so collector-side filtering becomes a second layer rather than the only one. The resulting line still carries route, status, duration, and identifiers, while the password and token are gone before serialisation. Runnable miniature: const raw1 = { level: "info", userId: "u1", password: "placeholder-secret", token: "placeholder-token", route: "/pay" }; const safe1 = { ...raw1, password: "[REDACTED]", token: "[REDACTED]" }; console.log(JSON.stringify(safe1));`,
      },
      {
        title: "Read percentiles like a user, not like an average",
        body: `Ten sampled route latencies in milliseconds are sorted; the median sits near the middle values while the tail stretches to nine hundred. Nearest-rank percentiles pick the value at the requested rank: p50 lands on the fifth ordered sample, p95 on the tenth in this intentionally tiny sample — which is precisely why production dashboards compute p95 over thousands of observations per window. The worked point is interpretive: the average of this set is about two hundred forty, a number no individual user experienced, while the tail values describe the people filing tickets. Runnable miniature: const lat2 = [45, 80, 120, 300, 900, 240, 60, 75, 110, 500]; const sorted2 = [...lat2].sort((a, b) => a - b); const pick2 = (p) => sorted2[Math.ceil(p * sorted2.length) - 1]; console.log("p50 " + pick2(0.5) + " p95 " + pick2(0.95)); const avg2 = lat2.reduce((a, b) => a + b, 0) / lat2.length; console.log("average " + avg2);`,
      },
      {
        title: "Price a slow invoice list with a trace waterfall",
        body: `Users report the invoice list is sometimes slow. The metric confirms p95 degradation on one route; representative traces decompose an 850-millisecond request into gateway, auth, a 700-millisecond database span, cache, and render, with span attributes showing a sequential scan over forty thousand rows where five were expected. The fix is a composite index matching the filter and sort, plus a missing tenant predicate found in the same span.

After deployment the same traces show the query at eight milliseconds and route p99 collapses. The argument ended because the waterfall priced it. Runnable miniature: const spans3 = [{ name: "gateway", ms: 40 }, { name: "auth", ms: 8 }, { name: "db-query", ms: 700 }, { name: "render", ms: 15 }]; const total3 = spans3.reduce((a, s) => a + s.ms, 0); const slowest3 = spans3.reduce((a, s) => (s.ms > a.ms ? s : a), spans3[0]); console.log("total ms " + total3); console.log("slowest " + slowest3.name + " " + slowest3.ms);`,
      },
      {
        title: "Turn a 99.9 percent SLO into a burn-rate page",
        body: `The thirty-day availability objective permits an error ratio of one tenth of one percent. When the observed ratio runs at one percent sustained, the service is burning budget ten times faster than allowed — roughly the whole month allowance in three days. Multi-window alerting pages on the fast burn because the slow graph would confirm the breach after users already absorbed it, while a one-hour ticket threshold catches the slower leak.

The policy response follows the budget state rather than opinions: freeze risky releases, spend the fortnight on the pool leak and retry storm the traces identified, then resume cadence. Runnable miniature: const budget4 = 0.001; const observed4 = 0.01; console.log("burn rate " + (observed4 / budget4).toFixed(1)); const allowanceMinutes4 = 30 * 24 * 60 * budget4; console.log("monthly allowance minutes " + allowanceMinutes4.toFixed(1));`,
      },
      {
        title: "Guard metric labels before cardinality guards you",
        body: `A proposed histogram gains a user identifier label to slice latency per customer. The cardinality review rejects it: ten thousand users times routes times status codes is a series explosion priced monthly, forever. The identifier moves to logs and traces, where per-event cost applies and a specific investigation can find it, and the metric keeps route template and status class labels whose values are bounded and enumerable.

The guard snippet encodes the allowlist as a set so the policy is executable in review. Runnable miniature: const allowedLabels5 = new Set(["route", "status"]); const ok5 = (labels) => labels.every((l) => allowedLabels5.has(l)); console.log(ok5(["route", "status"])); console.log(ok5(["route", "user_id"]));`,
      },
    ],
    exam: [
      {
        question: "Practice: liveness fails because the database is down, so the orchestrator restarts pods in a loop. What went wrong conceptually?",
        answer: `Practice solution: a dependency check was wired into liveness, whose contract is only should this process restart. Restarting cannot fix a down database, so the fleet restart-storms while the real fault sits downstream. Dependency health belongs in readiness, which removes instances from traffic without killing them; liveness should check only local deadlock and wedged state.`,
      },
      {
        question: "Practice: why alert on burn rate instead of a fixed error count?",
        answer: `Practice solution: burn rate normalises failure against the objective and the window. A fixed count pages trivially on high-traffic services and never on low-traffic ones, while burn pages exactly when the allowance is being consumed fast enough to breach the SLO. Multi-window burn alerts separate minutes-fast catastrophes from day-scale leaks with different urgent actions.`,
      },
      {
        question: "Practice: metrics show p99 doubled; what do traces add that metrics cannot?",
        answer: `Practice solution: causality per request. Metrics localise the route and the time; the trace waterfall localises the millisecond cost to a specific downstream span — a query plan, a lock wait, a provider call — with attributes attached. Fixing without that localisation is guessing which component to change, and the guess usually lands on the wrong service.`,
      },
      {
        question: "Practice: a metric labelled by user identifier passes review. Predict the bill and the fix.",
        answer: `Practice solution: series count multiplies by users forever, storage and query costs climb, and dashboards slow until the metric is dropped in a panic. High-detail identifiers belong in logs and traces priced per event; metrics keep bounded labels such as route template and status class. Cardinality is a design review item, not a billing surprise.`,
      },
      {
        question: "Practice: collector dies at peak and request latency spikes. Which design rule was violated?",
        answer: `Practice solution: telemetry must fail open. Blocking exporters couple application availability to pipeline health, so a collector outage becomes a user outage. Bounded queues, batching, and drop-under-pressure semantics keep signals expendable; the collector is monitored separately precisely so its silence is itself an alert.`,
      },
    ],
    cheat: [
      "Logs answer what, metrics answer how much, traces answer where time went.",
      "JSON logs with request id; redact at source; errors kept at 100 percent.",
      "RED for services, USE for resources; golden signals on one dashboard page.",
      "p50 typical, p95 daily tail, p99 the ticket generators; averages hide users.",
      "Bounded labels only on metrics; user ids live in logs and traces.",
      "Spans propagate via headers and queue attributes; propagation is not auth.",
      "Tail sampling: keep all errors and slow traces, sample routine success.",
      "Liveness restarts, readiness routes, startup covers slow boots.",
      "SLI measures user outcomes; SLO is the target; budget is the remainder.",
      "Burn-rate alerts multi-window; page symptoms, ticket slow burns.",
      "Every page links a runbook: diagnose, mitigate, escalate, in order.",
      "Telemetry fails open and is redacted twice; kill the collector in drills.",
    ],
    recap: `Observability is evidence engineering: structured redacted logs reconstruct events, RED and USE metrics summarise user impact and saturation under strict cardinality budgets, propagated traces price every hop of a single request, and SLOs with burn-rate alerting convert those signals into a reliability budget the whole organisation can spend deliberately. The instrument-panel rule ends most incidents the same way — the panel says what users feel, the trace says where it went, the log says exactly what happened, and the runbook says what to do next.`,
    code: {
      title: "Structured log builder with redaction and percentile check",
      language: "javascript",
      code: `function safeLog(fields) {
  const out = { ...fields };
  for (const k of ["password", "token", "authorization", "cookie"]) {
    if (k in out) out[k] = "[REDACTED]";
  }
  return out;
}
function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(p * sorted.length) - 1];
}
const line = safeLog({ level: "info", route: "/api/invoices", status: 500, token: "placeholder" });
console.log(JSON.stringify(line));
console.log("p95 ms: " + percentile([40, 90, 130, 260, 640], 0.95));`,
      explanation: `Redaction happens before serialisation so no pipeline tier ever holds the secret, and the nearest-rank percentile mirrors how dashboards summarise latency histograms. Wire the same fields into your logger and trace context.`,
    },
    diagram: {
      title: "One request, three signals, joined by identifiers",
      caption: "Metrics find the route, traces find the hop, logs find the event.",
      mermaid: `flowchart LR
 R[Request] --> M[Metrics RED]
 R --> T[Trace spans]
 R --> L[JSON logs]
 M --> A[Alert on burn]
 A --> D[Dashboard]
 D --> T
 T --> L`,
    },
  },
  "web-dev-production-engineering-web-security": {
    intro: `Imagine a nightclub with one bouncer who knows every regular by face, versus a guest-list club where the list is reprinted each evening with a fresh credential, the doors are labelled, and the coat check refuses anything that looks like a weapon. Content Security Policy and the surrounding security headers are the guest-list version of browser security: every response names exactly which origins may supply scripts, styles, images, connections, and frames, and anything arriving without tonight's credential is refused at execution, even if an attacker smuggled it inside a trusted page. Around that door sit the rest of the craft this lesson teaches to OWASP rigour: threat modelling with STRIDE so controls answer real attack paths, output encoding at the exact sink, strict server-side validation with parameterised queries, broken-access-control tests that try every tenant boundary, SSRF guards that allowlist destinations and reject private address space after DNS resolution, hardened sessions and authentication throttles, and a supply chain of locked, audited, pinned dependencies.

Most breaches are boring mistakes — unvalidated input, unescaped output, a forgotten permission check, a secret committed on a Friday — and boring mistakes are preventable by design. The standard here is verification: scanners, adversarial tests, and header audits that prove controls present on the running system, because attackers probe the deployed app, not the intentions in the repo.`,
    prereq: `Recall Cloud Deployment for scoped identity, runtime secrets, and private networks, plus Authentication and Authorization for sessions and access checks at the application layer. The single idea is the trust boundary: untrusted input becomes dangerous at the sink that interprets it, while identity decides who may reach that sink. If tenant isolation, credential storage, or header injection is unfamiliar, revisit Authentication and Authorization first, because this lesson assumes those checks exist and then hardens their surroundings.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| OWASP Top 10 | Broken access control, injection, XSS, CSRF, SSRF | Validate & authorize server-side |
| Least privilege | DB user, IAM roles, and API keys get minimum scopes | Rotate leaked keys immediately |
| Supply chain | Audit lockfiles, pin GitHub Action SHAs, enable Dependabot | Review deps before adding |`,
    foundations: `Start with assets, actors, and trust boundaries: data classified by sensitivity, entry points where untrusted input crosses — every HTTP route, webhook, upload, queue message, outbound fetch — and actors from anonymous internet to compromised client. STRIDE brainstorms per boundary: spoofing identity, tampering data, repudiation of actions, information disclosure, denial of service, and elevation of privilege. The OWASP API Security Top 10 names the recurring failures: broken object-level authorisation (BOLA), broken authentication, broken object property-level authorisation including mass assignment, unrestricted resource consumption, broken function-level authorisation, unrestricted access to sensitive business flows, server-side request forgery (SSRF), security misconfiguration, improper inventory management such as zombie endpoints, and unsafe consumption of third-party APIs.

The web-facing counterparts are injection, cross-site scripting (XSS), broken access control, and cryptographic failures. Controls layer so no single failure is fatal because layers are independent, not duplicated slogans: transport (HTTPS everywhere, HSTS with long max-age once every subdomain is ready), browser headers (CSP, frame-ancestors, nosniff, Referrer-Policy, Permissions-Policy), input (schema validation with types before coercion, allowlists for dynamic fragments, size bounds), identity (session-derived actor, per-object and per-function checks, tenant predicate in every query), injection proofing (parameterised queries everywhere, strict scalar schemas rejecting operator objects, no shell or template evaluation of input), egress (SSRF guard stack), abuse (rate limits per address and per account backed by a shared store), and secrets hygiene (manager-injected credentials, redacted logs, rotation on suspicion). Personal data is a liability to minimise: collect against a stated purpose, set retention, and make export and deletion work across stores, caches, and analytics copies.`,
    concepts: [
      {
        title: "Start here: encode at the sink, because context decides what safe means",
        body: `Tiny example: a comment reads exactly as its author typed it, including a script element with an onerror handler. Rendered as raw HTML it executes in every reader's session; rendered as text it is inert curiosity. The defence is output encoding chosen for the exact sink — element content, attribute value, JavaScript string, URL component, and CSS context each have different dangerous characters, which is why one generic escape applied early fails: encoding for HTML and then placing the result inside a script string still leaves a breakout.

Frameworks help by escaping by default — JSX text interpolation and auto-escaping templates — and the discipline is never opting out casually: every raw-HTML escape hatch is audited, fed only through an allowlist sanitiser such as DOMPurify with a narrow tag set, and paired with a regression test carrying the original payload. APIs return JSON with the correct content type plus nosniff so browsers never re-interpret data as HTML. Input sanitisation for rich text is the second layer, stripping disallowed markup at write time, but encoding at the sink remains primary because it is deterministic per context while sanitisation guesses intent and fails open on unknown contexts.

Content Security Policy is the third layer, converting any surviving injection into a blocked execution with a violation report.`,
      },
      {
        title: "CSP exact semantics: fallbacks, nonces, hashes, and strict-dynamic",
        body: `A Content Security Policy is delivered per response as an enforcing header, a report-only header that observes without blocking, or a meta element early in the document with the restriction that frame-ancestors and several reporting directives cannot be delivered that way at all. The policy is a semicolon-separated list of directives, each naming a category and a source list. default-src is merely the fallback for fetch directives that lack their own setting — script-src, style-src, img-src, font-src, media-src, connect-src for fetch and WebSocket destinations, frame-src for embedded frames, worker-src falling back through child-src then script-src then default-src, manifest-src, and object-src, which should be set to none to kill legacy plugin content. Several directives never fall back and must be set explicitly: frame-ancestors governs who may embed this page and cannot be inherited from default-src, form-action governs form submission targets, and base-uri governs the base element that hijacks relative URLs.

Script trust has three mechanisms with precise behaviours. A nonce is a per-response unpredictable value, at least sixteen random bytes base64-encoded, emitted in the policy and as an attribute on legitimate inline scripts; injected scripts lack it and die even inside trusted pages, while a reused or cached nonce is a photocopied guest list and provides nothing. A hash source pins the exact bytes of a static inline block, so one changed space blocks it — right for immutable bootstraps, wrong for anything templated. strict-dynamic changes the trust model entirely: beside a nonce or hash, host allowlists and unsafe-inline in script-src are ignored, and trust propagates from trusted scripts to scripts they load, which shrinks the blast radius of a compromised allowed host.

Multiple enforcing policies intersect, so the stricter result wins; coordinate to exactly one assembled in one place.

\`\`\`widget
{"kind":"httpcache","preset":"csp"}
\`\`\`

**Try it.** Toggle CSP script nonces and \`frame-ancestors\` to test defense-in-depth against XSS and clickjacking.`,
      },
      {
        title: "The header stack and the rollout that survives contact with production",
        body: `CSP is deployed report-first or it deploys as an outage. Ship the candidate policy as report-only with a report-to endpoint naming a Reporting API group, collect violations for at least one full traffic cycle — two to four weeks for most properties — and triage them into legitimate inline scripts needing nonces, third-party hosts needing owned and dated allowlist entries, browser-extension noise to ignore, and genuine injections to investigate. Ingest reports defensively: strip query strings that may carry tokens, sample rather than hoard, and treat the endpoint as an attack surface for log injection.

Then fix classes, flip to enforcing behind a flag or staged rollout, and keep report-only running permanently so the next vendor tag is telemetry before it is breakage. Beside CSP: Strict-Transport-Security is HTTPS enforcement with memory — max-age in seconds, includeSubDomains only when every subdomain is HTTPS-ready, and the preload token does nothing by itself, being a declaration of eligibility for browser preload lists whose inclusion is the irreversible act; a first-visit plaintext response claiming HSTS is ignored, which is the gap preload exists to close. frame-ancestors none defeats clickjacking where an invisible overlay steals clicks on genuine buttons, superseding legacy X-Frame-Options, which modern browsers ignore when both are present. Referrer-Policy strict-origin-when-cross-origin is the sane default, sending origin only cross-origin and nothing on downgrade, while unsafe-url leaks full URLs including tokens to third parties.

Permissions-Policy switches off camera, microphone, geolocation, and payment where the product does not need them, and nosniff forces browsers to honour declared content types.`,
      },
      {
        title: "Broken access control is the breach: BOLA, function checks, and tenant predicates",
        body: `The signature API breach needs no sophistication: create an account, read your own invoice identifier, increment it, repeat. BOLA — broken object-level authorisation, also called insecure direct object reference — works because the handler authenticated the caller and never asked whether this object belongs to them. The structural cure has three parts.

The actor is derived from the authenticated session, never from a client-supplied header or body field. Tenant and ownership identity are injected as predicates inside every query, backed by composite indexes beginning with tenant and, where the stakes warrant, database row-level security as the backstop when application code forgets. Invisible resources answer 404 rather than 403 where existence itself is sensitive, so cross-tenant probing learns nothing.

Function-level authorisation is the sibling hole: an admin-only operation reachable through an alternate route, a zombie versioned path, or a service entry point that checks only authentication. The cure is one central policy decision — actor, action, resource, context in, allow or deny out — evaluated in service code that every transport path traverses. Property-level authorisation closes the write side: strict schemas reject unknown fields so mass assignment cannot smuggle role or tenant values, and response DTO allowlists ensure sensitive properties never serialise.

Deny-by-default means new endpoints start closed. The test artefact is a policy matrix: actors crossed with actions on seeded tenants, asserting the refusal cells, because the interesting cells in authorisation are the ways in that must fail.`,
      },
      {
        title: "Authentication and sessions that assume attack: hashing, throttles, and rotation",
        body: `Passwords are stored only as slow adaptive hashes — Argon2id preferred, bcrypt or scrypt acceptable — with per-password random salts and parameters tuned so verification costs roughly a hundred to two hundred fifty milliseconds on production hardware: snappy for one login, ruinous for offline guessing after a database leak. Login compares in constant time and runs the expensive verification against a dummy hash when the account does not exist, so response timing cannot enumerate registered emails; failure messages stay generic. Abuse controls layer by identity and address: progressive delays and lockouts, rate limits backed by a shared store so limits agree across replicas instead of multiplying by instance count, breached-password screening, and multi-factor authentication — TOTP or WebAuthn passkeys — for privileged accounts.

Sessions for browser-first apps are server-side records keyed by an opaque random identifier of at least 128 bits, carried in a cookie that is HttpOnly so script cannot read it, Secure so HTTPS only carries it, and SameSite Lax or Strict so cross-site posts ride without it; a fresh identifier is minted at login and privilege change to kill session fixation, idle and absolute expiries both apply, and logout deletes the server record as well as clearing the cookie with matching attributes. Where bearer tokens fit non-browser clients, access tokens stay short-lived with issuer, audience, expiry, and algorithm verified strictly, refresh tokens rotate with family-wide revocation on reuse, and nothing session-bearing lives in script-readable storage. Cross-site request forgery is answered in layers: SameSite, custom-header or content-type requirements cross-site forms cannot produce, double-submit tokens, and Origin checks — never state change on GET.`,
      },
      {
        title: "SSRF: your server fetching attacker-chosen URLs is a proxy into your network",
        body: `Every feature that fetches a URL influenced by input — import-from-URL, avatar by URL, link unfurlers, webhook testers, PDF renderers, tenant-registered callback URLs — is server-side request forgery surface. The valuable targets are short and well known: cloud metadata services at the link-local address holding instance credentials, loopback admin panels, internal microservices that trust network origin, and neighbouring containers' database ports. String checks fail against decimal and octal IP encodings, IPv6 spellings, userinfo tricks, and DNS rebinding, where a hostname resolves public at check time and private at fetch time.

The guard stack is layered because each layer alone has a bypass story. Prefer a hostname allowlist whenever the destination set is fixed, which is the only complete answer for known integrations. Where arbitrary hosts are a product requirement, parse strictly requiring https with no userinfo, resolve the hostname yourself and reject if any answer is private, loopback, link-local, unique-local, or shared address space for IPv4 or IPv6, then pin the connection to the validated address so rebinding cannot swap targets between check and use.

Treat redirects as new requests — revalidate every hop, cap the count, and never follow a public URL into private space. Cap response size, time, and content types, log every target host so scanner patterns are visible, and route egress through a filtering proxy where the platform allows it, so a new feature cannot quietly grow an unguarded fetch.`,
      },
      {
        title: "Injection families and resource bounds: starve every parser the attacker reaches",
        body: `Injection survives wherever data becomes structure. SQL injection dies where parameter binding is universal — placeholder parameters with values sent separately — so residual risk concentrates in dynamic fragments: ORDER BY columns, table names in admin tooling, LIKE patterns, and raw-query escape hatches, all allowlisted from fixed maps and never interpolated, including in admin consoles whose browsers carry trusted sessions. Document-store injection accepts operator objects from JSON bodies, keys beginning with dollar signs turning equality tests into query operators; strict scalar schemas with operator-key rejection close it.

Command injection lives in shell string interpolation; argument-array process execution without a shell, or no subprocess at all, closes it. Template injection compiles user text as template syntax in server renderers; escape by default and never compile input. Prototype pollution merges attacker JSON into objects with crafted keys that corrupt defaults; reject dangerous keys in schemas.

Regex denial of service turns catastrophic-backtracking patterns on attacker text into CPU hangs; bound lengths before matching and prefer linear scanners on hot paths. Resource exhaustion is the availability face of the same family: unbounded list sizes, deep offsets, megabyte JSON bodies, decompression bombs, GraphQL depth amplification — answered by server-side page ceilings, parser body caps, per-route timeouts and concurrency budgets, and query timeouts. Business-flow abuse outlives raw rate limits — coupon stacking, bonus farming, catalogue scraping — answered flow by flow with idempotency keys on money movements, per-tenant feature quotas, and audit trails that make abuse attributable.`,
      },
      {
        title: "Supply-chain defence: your dependencies are production code you did not write",
        body: `A typical web application is eighty to ninety percent dependency code, so the supply chain is the codebase minus authorship. The baseline is boring and total: a committed lockfile pins the exact tree, installs run frozen from it, and the package manager version itself is pinned. Audits run in CI against that lockfile before every release, triaged by reachability — a critical advisory in a parser your upload route exercises is a launch blocker, the same advisory in a dev-only tool is scheduled work with a documented reason and review date; forced auto-fixes that jump majors are never applied blind, changelogs are read, and upgrades land as reviewed pull requests validated by the full pipeline.

Audits match known advisories only, so they cannot catch a newly malicious or typosquatted package: new dependencies get ownership, maintenance, release-age, and transcript review, lockfile diffs are read like code, install scripts are inspected before first execution and approved minimally, and registry signatures are verified where supported. Dependency confusion is prevented by scoping internal packages under an organisation name served from a private registry, so a public lookalike with a higher version cannot win resolution. GitHub Actions are pinned by commit SHA, secrets are scanned pre-commit, a software bill of materials inventories the tree for the day an advisory lands, and base images update on schedule rather than accumulating silent vulnerabilities.

> **Common traps.** Relying on client-side route guards (\`if (!user.isAdmin) redirect()\`) as security — an attacker simply calls the backend API endpoint directly with \`curl\`.

**Quick self-check.** Why must every authorization check happen on the backend even when the frontend hides the Admin button?`,
      },
    ],
    worked: [
      {
        title: "Roll out CSP report-first, then enforce with nonces",
        body: `Week one ships the candidate policy as report-only alongside a reporting endpoint, with default-src self as the fallback, object-src none, frame-ancestors none, base-uri self, and form-action self set explicitly because none of those fall back. Three weeks of violations sort into classes: a vendor inline bootstrap needing the per-response nonce, an analytics host new subdomain needing a connect-src entry with an owner, a settings-page callback executing caller-chosen code that gets deleted, and extension noise ignored. Framework integration stamps the nonce attribute on legitimate inline blocks; responses carrying nonces are marked private so no shared cache replays the credential.

Enforcing ships behind a flag with report-only kept permanently. The first genuine injection attempt later arrives as a violation report with no user impact — the guest list working as advertised. Runnable miniature: import { randomBytes } from "node:crypto"; const nonce1 = randomBytes(16).toString("base64"); const policy1 = "default-src 'self'; script-src 'self' 'strict-dynamic' 'nonce-" + nonce1 + "'; object-src 'none'; frame-ancestors 'none'"; console.log(policy1.length > 80); console.log("nonce chars: " + nonce1.length);`,
      },
      {
        title: "Close a stored-XSS hole end to end",
        body: `Comments are rendered from a stored field through a raw-HTML path to support bold markup, and an attacker stores a script element whose error handler exfiltrates the page context. The fix chain has four links. Rendering switches to text semantics — the stored string is assigned as text content, never parsed as markup — for plain comments.

Genuinely rich fields go through an allowlist sanitiser at write time permitting a few formatting tags and https links only, with attributes stripped. Existing stored payloads are rescanned and neutralised rather than trusted to be inert. CSP with nonces stands behind all of it, so even a surviving payload lacks execution rights.

A regression test stores the exact attack string and asserts it renders as inert text. Runnable miniature: const payload2 = "script element with onerror handler"; const el2 = { textContent: "" }; el2.textContent = payload2; console.log("stored as text: " + (el2.textContent === payload2)); console.log("markup parsed: false");`,
      },
      {
        title: "Guard an import-from-URL feature against SSRF",
        body: `The feature promises to fetch an avatar from a user-supplied URL. The guard requires https with no userinfo, checks the host against an allowlist where the integration allows it, resolves the hostname and rejects any private, loopback, link-local, or shared-space answer, pins the fetch to the validated address, and revalidates each redirect hop with caps on count, size, and time. The self-test fires the metadata address, a documentation-range public address that should pass the address half of the check, a plaintext http URL that must fail, and a name resolving inward — the last being the rebinding shape string checks miss. Runnable miniature: const allowedHosts3 = new Set(["images.example.com"]); function blocked3(urlText, resolvedIps) { let u; try { u = new URL(urlText); } catch { return true; } if (u.protocol !== "https:") return true; if (u.username || u.password) return true; if (!allowedHosts3.has(u.hostname)) return true; return resolvedIps.some((ip) => ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("172.16.") || ip.startsWith("127.") || ip.startsWith("169.254.") || ip === "::1"); } console.log("public resolves ok, blocked = " + blocked3("https://images.example.com/a.png", ["203.0.113.10"])); console.log("metadata resolves inward, blocked = " + blocked3("https://images.example.com/a.png", ["169.254.169.254"])); console.log("plaintext http, blocked = " + blocked3("http://images.example.com/a.png", ["203.0.113.10"]));`,
      },
      {
        title: "Verify passwords without a timing oracle",
        body: `Registration derives a key with a memory-hard function and a random per-password salt, storing the parameters beside the digest. Login recomputes with the stored parameters and compares digests in constant time; when the account is absent it still derives against a dummy salt so timing cannot enumerate users. The miniature uses deliberately modest parameters for speed in a test harness — production parameters are tuned to the hundred-to-two-hundred-fifty millisecond band on real hardware and stored per record so they can rise over time with transparent rehashing at next login. Runnable miniature: import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto"; const salt4 = randomBytes(16); const opts4 = { N: 1024, r: 8, p: 1 }; const stored4 = scryptSync("placeholder-password-for-lesson", salt4, 32, opts4); const goodMatch4 = timingSafeEqual(stored4, scryptSync("placeholder-password-for-lesson", salt4, 32, opts4)); const badMatch4 = timingSafeEqual(stored4, scryptSync("wrong-placeholder", salt4, 32, opts4)); console.log("correct password verifies: " + goodMatch4); console.log("wrong password verifies: " + badMatch4);`,
      },
      {
        title: "Bound the auth endpoints with a shared token bucket",
        body: `Login attempts are throttled per account and per address, with the counter in a shared store so the limit means the same thing on every replica — an in-process counter silently multiplies the allowance by instance count. The token-bucket miniature shows the mechanics: tokens refill one per second up to capacity, each attempt spends one, and exhaustion answers 429 with a retry delay while the failure looks identical to the user. Progressive delay and lockout sit behind the bucket for credential-stuffing campaigns, and every throttle event is logged as a security signal rather than user noise. Runnable miniature: const bucket5 = { tokens: 5, capacity: 5, lastMs: 1000 }; function take5(nowMs) { const refill5 = Math.floor((nowMs - bucket5.lastMs) / 1000); bucket5.tokens = Math.min(bucket5.capacity, bucket5.tokens + refill5); bucket5.lastMs = nowMs; if (bucket5.tokens > 0) { bucket5.tokens -= 1; return true; } return false; } const attempts5 = [take5(1000), take5(1000), take5(1000), take5(1000), take5(1000), take5(1000)]; console.log(attempts5.join(",")); console.log("after 6 seconds: " + take5(7000));`,
      },
      {
        title: "Harden one endpoint as a policy matrix, then test the refusals",
        body: `Subject: update an invoice note, tenant-scoped. Assets: invoice contents and the audit trail. Boundaries: anonymous to session, session to tenant scope, tenant to database. STRIDE walk: spoofing — actor comes from the session only; tampering — body fields cannot retarget tenant or owner because strict schema rejects them; repudiation — the change is audit-logged with actor and request id; disclosure — cross-tenant probes answer 404 like absent rows; denial — per-user rate limit bounds spam; elevation — viewer role cannot update, editor in another tenant answers 404.

The implementation maps validated input explicitly, scopes the lookup by tenant, evaluates the policy in service code, and returns a DTO. The security suite then asserts every matrix cell, the mass-assignment attempt, the oversize body, and the injection strings, because untested authorisation is a hope. Runnable miniature: const incoming6 = { note: "updated", tenantId: "tenant-b", role: "admin" }; const allowed6 = ["note"]; const clean6 = {}; for (const k of allowed6) { if (k in incoming6) clean6[k] = incoming6[k]; } const query6 = { text: "UPDATE invoices SET note = ?

WHERE id = ? AND tenant_id = ?", values: [clean6.note, "inv_1", "tenant-a"] }; console.log(JSON.stringify(query6));`,
      },
    ],
    exam: [
      {
        question: "Practice: script-src carries strict-dynamic, a nonce, and a host allowlist. Which decides a load?",
        answer: `Practice solution: the nonce and hashes decide, and trust propagates from scripts they authorise to scripts those scripts load. Under strict-dynamic semantics the host allowlist and any unsafe-inline in the same directive are ignored — the browser does not fall back to origin checks once a trusted script is loader. An attacker script without the nonce cannot bootstrap trust by loading from an allowed host.`,
      },
      {
        question: "Practice: default-src is none, yet an attacker site frames your settings page. Which directive was missing?",
        answer: `Practice solution: frame-ancestors, which governs embedding and never falls back to default-src. default-src none restricts fetches your page makes; being framed is governed solely by frame-ancestors — plus legacy X-Frame-Options for old engines. base-uri and form-action share the no-fallback family and must each be set explicitly. frame-ancestors also cannot arrive via meta element.`,
      },
      {
        question: "Practice: SameSite Lax cookies are set. Is CSRF solved?",
        answer: `Practice solution: reduced, not solved. SameSite blocks most cross-site POST cookies in modern browsers, but same-site subdomain attacks, older clients, and XSS-driven forgery bypass it. State-changing routes keep a second wall — custom-header or content-type requirements, double-submit tokens, or Origin checks — and never change state on GET.`,
      },
      {
        question: "Practice: the SSRF guard checks the hostname with string matching. Name two bypass shapes.",
        answer: `Practice solution: first, DNS rebinding — the name resolves public during the check and private at fetch time, defeated only by resolving yourself, rejecting private answers, and pinning the connection. Second, encoding spellings — decimal or octal IP forms, IPv6 equivalents, and userinfo tricks that string matching never anticipated. Parsing plus resolved-address rejection plus redirect revalidation is the stack; allowlists replace it entirely where destinations are fixed.`,
      },
      {
        question: "Practice: audit flags a critical in a transitive dependency. First three moves?",
        answer: `Practice solution: establish reachability — whether your runtime, build, or deploy paths actually execute the vulnerable code, and on what input. Triage severity against that reachability, then apply the patched version — override for transitives — through a reviewed change with the full pipeline green, never a blind forced fix across majors. Document any deferral with reason and review date. If the vulnerable path handled untrusted input, treat exposure as live until deployed.`,
      },
      {
        question: "Practice: why does output encoding outrank input sanitisation for XSS?",
        answer: `Practice solution: encoding at the exact sink — HTML content, attribute, script string, URL, CSS — neutralises by context with certainty, while sanitisation at input guesses intent and context and fails open on shapes it did not predict. Both layers belong, sanitisation first for stored rich text, encoding always at render; CSP then converts any survivor into a blocked, reported execution.`,
      },
    ],
    cheat: [
      "Threat-model first: assets, boundaries, STRIDE, abuse cases beside use cases.",
      "Encode at the sink per context; sanitise rich text; raw HTML paths audited.",
      "CSP: default-src fallback understood; non-fallback directives set explicitly.",
      "Nonces per response, unguessable, never cached; strict-dynamic propagates trust.",
      "Report-only first for a full cycle; enforce staged; reporting kept forever.",
      "HSTS when every subdomain is ready; frame-ancestors none; nosniff on.",
      "Actor from session; tenant predicate in every query; invisible answers 404.",
      "Strict schemas reject unknown fields; DTO allowlists on the way out.",
      "Argon2id hashing, constant-time compare, dummy verify, generic failures.",
      "HttpOnly Secure SameSite sessions, rotation on privilege change, server revoke.",
      "SSRF: allowlist hosts, resolve and reject private space, pin, revalidate redirects.",
      "Lockfile frozen installs, reachability-triaged audits, SHA-pinned actions, SBOM.",
    ],
    recap: `Web security is layered scepticism verified on the running system: threat models name the attack paths, encoding and parameterisation starve injection, tenant-scoped authorisation with refusal-tested policy matrices close broken access control, hardened authentication and revocable sessions resist credential abuse, CSP with per-response nonces and strict-dynamic turns surviving injections into blocked reports, SSRF guards police egress, and a locked audited supply chain keeps invited code honest. Attackers probe exactly one door at a time; the craft is making every door answer the same way.`,
    code: {
      title: "Mint a CSP nonce and assemble the policy",
      language: "javascript",
      code: `import { randomBytes } from "node:crypto";
function mintNonce() {
  return randomBytes(16).toString("base64");
}
const nonce = mintNonce();
const policy = [
  "default-src 'self'",
  "script-src 'self' 'strict-dynamic' 'nonce-" + nonce + "'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join("; ");
console.log(policy);`,
      explanation: `Sixteen random bytes give a 128-bit per-response nonce. strict-dynamic makes nonce trust propagate and ignores host lists beside it, the non-fallback directives are set explicitly, and object-src none kills plugin content. Responses carrying the nonce must not be shared-cached.`,
    },
    diagram: {
      title: "One request crosses every layer",
      caption: "Each layer assumes the previous one can fail.",
      mermaid: `flowchart LR
 T[TLS plus HSTS] --> H[Security headers]
 H --> V[Validation and authz]
 V --> Q[Parameterised query]
 Q --> D[DTO response]
 E[Egress guard] --> Q`,
    },
  },
  "web-dev-production-engineering-performance-and-scaling": {
    intro: `Imagine a kitchen during the lunch rush where the head chef swears the ovens are the problem, the ovens swear the prep station is, and nobody has timed a single ticket. Performance work without measurement is that argument with better clothes. This lesson teaches the measurement-first method end to end: define the user journey and its latency objective, read distributions instead of averages, find the dominating cost with traces and profiles, and fix that cost — usually the database, usually an N+1 query pattern or a missing index — before touching anything fashionable.

Around the core loop sit the scaling mechanics: stateless instances behind a load balancer, connection budgets that keep a fleet from drowning its database, caches placed at deliberate tiers with written staleness budgets, queues that move non-essential work off the request path, and load tests that locate the saturation knee where latency turns vertical. Little's Law ties the numbers together: concurrency equals throughput times latency, so every capacity conversation becomes arithmetic instead of vibes. The recurring rule governs the whole topic: change one variable, repeat the same measurement, keep the win, discard the folklore — and treat cost per thousand requests as a first-class metric, because performance and price are the same axis viewed from two desks.`,
    prereq: `Recall Observability and Reliability for RED signals and trace localisation, and Cloud Deployment for stateless containers behind a load balancer. The single idea is measurement before optimisation: name the user journey, read distributions, and fix the dominating cost first. If percentiles, Little's Law, connection budgets, or queue backpressure are unfamiliar, return to Observability and Reliability and Cloud Deployment, because scaling decisions here spend whatever those chapters measured.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Little's Law | Concurrency = Arrival Rate × Latency ($L = \\lambda W$) | Slow DB queries multiply active connections |
| Vertical vs Horizontal | Scale up first (simple); scale out when stateless + load-balanced | DB is usually first bottleneck |
| Profile first | Find the #1 bottleneck with traces/EXPLAIN before caching | Premature complexity hurts reliability |`,
    foundations: `Four quantities organise the field. Latency is how long one request takes, read as a distribution: p50 the median user, p95 the unlucky fifth, p99 the suffering tail — averages blend them into a number nobody experienced. Throughput is requests completed per second.

Concurrency is requests in flight at once, connected by Little's Law: average in-flight work equals arrival rate multiplied by average time in system, so at 120 requests per second spending 0.25 seconds each there are thirty in flight, and a pool, a queue, or an instance count below that arithmetic queues by design. Saturation is the point where a resource — CPU, event loop, connection pool, database lock, queue — can no longer absorb arrivals and latency rises superlinearly; the load-test knee makes saturation visible before users find it. The measurement stack: distributed traces price each hop, CPU profiles and flamegraphs show where cycles went, event-loop delay meters expose blocked Node handlers, heap profiles expose allocation churn, and database statements ranked by total time (calls multiplied by mean) name the queries that own the database.

The usual culprits repeat across stacks: N+1 query patterns, missing composite indexes for filter-plus-sort, sequential hops that could batch, unbounded payloads, synchronous heavy work on the request path, chatty clients, and caches absent or placed at the wrong tier. Optimisation is an evidence loop — baseline, single change, re-measure, keep or revert — because two changes at once teach nothing about either.`,
    concepts: [
      {
        title: "Start here: the average is a number nobody experienced",
        body: `Suppose nine requests finish in fifty milliseconds and one takes four seconds: the average, about four hundred milliseconds, describes no user who ever used the page. Percentiles rescue the conversation. The median, p50, is the typical experience and a safe regression baseline. p95 is the experience of the unlucky twentieth user — the level product managers recognise from support tickets. p99 is the tail where timeouts, retries, and abandonment live, and it is the percentile users quote when they say the app feels slow sometimes.

Separate successes from failures before reading percentiles, because a flood of instant error responses can make a broken route look fast. Then attach the distribution to a journey — homepage to checkout — rather than a single ping endpoint, since users endure sums of hops. The trace waterfall supplies the decomposition: which span dominates this route's p95.

The tiny worked set in the practice section makes the arithmetic literal, but the habit is the lesson: every performance claim in this module names a percentile, a route, a window, and a traffic level, or it is marketing, not engineering.`,
      },
      {
        title: "Little's Law turns capacity arguments into arithmetic",
        body: `Little's Law states that average concurrency equals throughput multiplied by average latency, for any stable system boundary you choose — an API, one route, a thread pool, a database. At two hundred requests per second with a quarter-second average latency, forty requests are in flight on average; size connection pools, worker concurrency, or instance counts below the peaks of that product and queueing appears by arithmetic necessity, then latency grows, which grows concurrency further — the congestion spiral behind most launch-day melts. The law also prices improvements honestly: halving latency at fixed throughput halves required concurrency, which is why removing one slow database hop can be worth more than two extra instances.

Its assumption is stability — arrivals roughly matching completions over the window — so spiky workloads need the same arithmetic per burst slice. Use it in three places: sizing pools against measured rate and latency, sanity-checking autoscaling triggers, and estimating dependency load when designing a fleet: replicas times per-instance pool must fit the database ceiling with headroom reserved for failover. Coordinated omission is the measurement trap beside it: closed-loop load generators that wait for responses hide queueing delay, flattering results exactly where the system saturates; arrival-rate models keep offered load honest.

\`\`\`widget
{"kind":"testinglab","preset":"load"}
\`\`\`

**Try it.** Drag the Virtual Users slider past 300 VUs to watch throughput flatten and p95 latency go exponential at the saturation knee.`,
      },
      {
        title: "The database is usually the bottleneck: N+1, indexes, and query budgets",
        body: `Most web performance is database performance wearing a costume. The N+1 pattern — one query for a list, then one query per row for its author, its items, its totals — turns a fifty-row page into fifty-one round trips, invisible at demo scale and fatal at production scale. The fixes are structural: joins and eager includes for fixed shapes, batched loaders that collect keys per request tick, and projection to only the columns the response needs.

Indexes answer the other half: composite indexes matching filter-plus-sort patterns, covering indexes where the query planner rewards them, and EXPLAIN ANALYZE on the real data volume to distinguish a plan the planner imagines from the plan it executes. Rank queries by total time — calls multiplied by mean execution — because a mediocre query called a million times outranks a terrible query called twice daily. Connection pooling is non-optional at concurrency: Postgres backends are heavyweight, so a pooler in transaction mode multiplexes client connections onto a bounded server set.

Reports and analytics reads belong on replicas or materialised summaries, transactional writes stay on the primary, and locks and long transactions get timeouts and statement budgets. A per-request query-count budget in the test suite — requests exceeding a small ceiling fail the build — keeps the pattern from re-entering silently.`,
      },
      {
        title: "Caching tiers are staleness contracts, decided before they are deployed",
        body: `A cache trades freshness for speed and money, and the trade is only safe when the staleness budget is written down per resource: five seconds for a price might be a support incident, five minutes for a catalogue description is imperceptible, an hour for a display name harms nobody, zero for a permission decision or a balance. Layers then sum against that budget — browser max-age plus CDN s-maxage plus application TTL ages add — so a five-minute budget cannot be three independent five-minute caches. Placement follows sharing and cost: browser cache for fingerprinted assets with immutable year-long tickets, CDN edge for public and semi-public pages with stale-while-revalidate absorbing origin hiccups, shared Redis for computed aggregates with singleflight protection so a hot key expiry does not stampede the database, and tiny in-process maps only for dictionaries too small to matter.

Cache-aside with TTL suits most computed reads; event-driven invalidation suits correctness-sensitive ones; negative caching with short TTLs absorbs miss storms for absent keys. Never place per-user private data in shared tiers, monitor hit ratios because a cache nobody hits is pure cost, and keep correctness keys out of eviction-volatile configurations. The cache stampede at expiry — every request recomputing simultaneously — is the failure the singleflight lock and stale-serving windows exist to prevent.`,
      },
      {
        title: "Move work off the request path: queues, workers, and honest backpressure",
        body: `Anything not required to compute the response should not compute during the response: email, image processing, report generation, third-party syncs, webhook delivery. Enqueue the job, answer 202 with a job identifier, and let workers scale independently at their own concurrency, with retries using exponential backoff and jitter, a dead-letter queue for poison jobs, and idempotency keys so redelivery cannot double-charge or double-send. Queue depth becomes the truest autoscaling signal for worker fleets, and per-queue separation keeps a bulk export backlog from starving transactional emails.

Backpressure is the honesty policy when downstream saturates: shed load with explicit 429 and retry guidance, or queue with visible delay — never buffer unboundedly in memory until the process dies. Progress reporting through a status endpoint or push channel closes the user experience loop for long jobs. The performance dividend is immediate and measurable: request p99 collapses to enqueue cost, capacity planning splits into interactive and batch shapes, and peaks cost worker instances that exist only while depth demands them.

The correctness dividend matters as much: retries stop corrupting the response path, and a crashed worker loses at most the redelivered job, not the user's checkout.`,
      },
      {
        title: "Scale the bottleneck, not the diagram: statelessness before replicas",
        body: `Horizontal scaling — more instances behind a load balancer — only works for what instances do not remember. Statelessness is therefore the prerequisite topic: sessions in a shared store or signed tokens instead of process memory, uploads in object storage instead of local disk, rate limits and caches in shared systems instead of per-process maps, configuration from the environment instead of instance edits. Process-local anything turns the load balancer into a slot machine: the same user lands on different memories each request, and sticky sessions merely hide the defect while forfeiting failover.

The allocator choice — round robin, least connections, weighted by capacity — distributes arrivals but cannot repair a bad capacity model; unhealthy instances must leave rotation through readiness checks, and deploys drain long requests and streams before instances exit. Vertical scaling, a bigger instance, stays in the toolbox for single-threaded bottlenecks and databases up to their ceiling, trading simplicity for a hard cap. The connection-budget arithmetic fences enthusiasm: fourteen API replicas with pools of fifteen already claim two hundred ten database connections, so scaling the stateless tier without budgeting the stateful tier moves the outage downstream with confidence.

Scale the measured bottleneck, in order, and re-measure after each step.`,
      },
      {
        title: "Load testing to the knee: test types, arrival honesty, and capacity proof",
        body: `Load testing exists to find saturation before users do, and the test type names the question. A load test holds expected peak traffic and verifies objectives. A stress test pushes past capacity to observe failure shape — graceful degradation or cascade. A spike test applies sudden surges to expose autoscaling lag and cold-start cliffs.

A soak test runs moderate load for hours to expose leaks, fragmentation, and slow saturation. Tools such as k6 script realistic journeys — mixed endpoint ratios, think time, authenticated sessions — against staging-shaped environments, ramping arrivals until p95 latency or error thresholds cross; that crossing is the knee, and capacity targets are provisioned below it with headroom, typically autoscaling triggers near sixty percent utilisation of the knee resource. Two honesty rules matter more than tool choice.

Arrival-rate models offer load independent of response speed, avoiding coordinated omission, where closed-loop virtual users politely wait and hide queueing. And the load generator itself must be proven innocent — enough generator CPU and network headroom that the client never becomes the bottleneck being measured. Report capacity per dependency: API instances at the knee, database connections at the knee, queue drain rate at the knee — the first wall reached is the next engineering ticket, in that order.`,
      },
      {
        title: "Splitting systems: modular monoliths, gateways, and honest microservice boundaries",
        body: `Scaling teams eventually tempts splitting code into services, and the catalogue of mistakes is consistent. Splitting by technical layer — one service for data access, one for business rules — manufactures chatty distributed monoliths that deploy together and fail together. The boundary that survives is the business capability with its own data ownership: notifications owns its tables and publishes events, billing owns pricing state, and no service writes another's database, because shared writes couple release trains invisibly.

The modular monolith — one deployable with enforced internal module boundaries — is the staging ground: extract a module into a service only when independent scaling, independent deploy cadence, or team autonomy pays the network tax of timeouts, retries, versioned payloads, and observability across hops. Gateways and load balancers are different tools: the load balancer distributes to healthy instances by connection or request, the API gateway adds policy — authentication termination, rate limits, routing by client — but must not become a second business-logic layer or the sole authorisation system, since every service still authorises per object. A backend-for-frontend shapes responses per client experience where payload fan-out justifies it.

Data scaling is its own ladder: fix queries and indexes first, then read replicas, then partitioning, and sharding last, choosing shard keys by query shape — tenant for multi-tenant scatter control, hash for insert spread — because more API replicas never scale a saturated database.

> **Common traps.** Adding 10 more stateless API servers when the real bottleneck is an unindexed PostgreSQL table — adding API pods just opens 10× more DB connections and crashes Postgres faster!

**Quick self-check.** By Little's Law, if your API handles 200 req/s and a slow DB query raises average latency from 50 ms to 500 ms, how many times more concurrent requests are now in flight?`,
      },
    ],
    worked: [
      {
        title: "Delete an N+1 that only fired on the admin page",
        body: `The invoice admin list issues one query for invoices plus two per row for items and customer: at one hundred fifty rows that is three hundred one round trips and a six-second page invisible to ordinary users. The fix is one query with the relations included and columns projected, behind a composite index on tenant and creation time. The page drops to ninety milliseconds, and a query-count budget joins the test suite so any request issuing more than a small ceiling of queries fails the build. Runnable miniature: const rows1 = [{ id: 1 }, { id: 2 }, { id: 3 }]; let naiveQueries1 = 1; for (const r of rows1) { naiveQueries1 += 2; } console.log("naive queries: " + naiveQueries1); console.log("batched queries: 1");`,
      },
      {
        title: "Size concurrency with Little's Law before buying instances",
        body: `Traffic measures two hundred requests per second at a quarter-second average latency for the checkout path. Little's Law says fifty requests are in flight on average; peaks run higher, so pools and worker concurrency are sized above the peak product, not the average. When an index change later halves checkout latency, the same law certifies that required concurrency halves too, and the instance count can fall without touching SLOs. Runnable miniature: const lambda2 = 200; const waitSeconds2 = 0.25; const inFlight2 = lambda2 * waitSeconds2; console.log("average in flight: " + inFlight2); console.log("after halving latency: " + lambda2 * (waitSeconds2 / 2));`,
      },
      {
        title: "Price a cache tier with hit-ratio arithmetic",
        body: `The catalogue read path serves two hundred requests per second; Redis reports an eighty-two percent hit ratio at steady state. Origin therefore sees thirty-six requests per second instead of two hundred, and the database headroom bought by the cache is priced directly. The review also checks the failure side: when the cache flushes, singleflight plus stale-while-revalidate keeps the stampede bounded while the origin warms. Runnable miniature: const hits3 = 8200; const misses3 = 1800; const ratio3 = hits3 / (hits3 + misses3); const originRps3 = (1 - ratio3) * 200; console.log("hit ratio: " + ratio3.toFixed(2)); console.log("origin rps: " + originRps3.toFixed(0));`,
      },
      {
        title: "Cache-aside with a staleness budget that sums across layers",
        body: `A product summary may be five minutes stale. The budget is split explicitly: CDN serves sixty seconds, the application cache holds one hundred eighty, and the remaining margin absorbs clock and propagation slop — layers sum, they do not each get the full budget. The miniature simulates the application tier: first call computes and stores with an expiry, the second within TTL reuses, and expiry recomputes. Runnable miniature: const cache4 = { value: null, expiresAt: 0 }; function getSummary4(nowMs) { if (cache4.value !== null && nowMs < cache4.expiresAt) return cache4.value; cache4.value = "summary-v1"; cache4.expiresAt = nowMs + 180000; return cache4.value; } console.log(getSummary4(1000)); console.log(getSummary4(2000)); console.log(getSummary4(500000));`,
      },
      {
        title: "Budget connections before scaling replicas",
        body: `The proposal doubles API replicas from seven to fourteen for a launch. Each instance pools fifteen database connections, so the fleet claim rises from one hundred five to two hundred ten against a database ceiling of two hundred fifty with thirty reserved for failover and jobs. The doubled fleet fits only because the budget was checked; one more doubling would not, and the failure would present as application connection errors at peak.

The pooler decision rides along: transaction-mode pooling multiplexes clients so replica growth stops multiplying server backends one-for-one. Runnable miniature: const replicas5 = 14; const poolSize5 = 15; const needed5 = replicas5 * poolSize5; const ceiling5 = 250; const reserve5 = 30; console.log("needed: " + needed5); console.log("fits with reserve: " + (needed5 <= ceiling5 - reserve5));`,
      },
      {
        title: "Read a load-test knee and set the autoscale trigger below it",
        body: `The ramp holds p95 near two hundred forty milliseconds until offered load crosses roughly nine hundred requests per second, where pool wait queues explode latency superlinearly — the knee. The database pool, not CPU, saturates first, so the next ticket is pool and query work, and autoscaling is armed below the knee at about sixty percent with queue-depth signals for workers. The spike test then verifies the fleet reaches the knee load within the ramp the marketing launch will actually produce. Runnable miniature: const knee6 = 900; const trigger6 = Math.round(knee6 * 0.6); const offeredPeak6 = 1400; console.log("autoscale trigger rps: " + trigger6); console.log("peak covered by replicas beyond knee: " + (offeredPeak6 > knee6));`,
      },
    ],
    exam: [
      {
        question: "Practice: a page feels slow. What is the correct first engineering action?",
        answer: `Practice solution: instrument and read a trace — percentiles per route, then the span waterfall for the slowest representative request — and attack the dominating span. Changing code without measurement is gambling; the dominant cost is usually one database pattern, and the trace prices it. Baseline first, one change, re-measure.`,
      },
      {
        question: "Practice: why must averages be banned from performance reports?",
        answer: `Practice solution: averages blend the median experience with the suffering tail into a number no user lived, hiding exactly the slow minority that files tickets and abandons. Percentiles p50, p95, and p99 separate typical from tail; successes and failures are read separately so instant errors cannot flatter a broken route.`,
      },
      {
        question: "Practice: replicas were doubled and the database melted anyway. Explain with Little's Law terms.",
        answer: `Practice solution: stateless replicas raised offered concurrency against a stateful ceiling. Each replica multiplied pool claims, Little's Law concurrency at the database exceeded its connection and CPU budget, and queueing spiralled. Scale was applied to the wrong tier; the connection budget and the knee resource had to be fixed first.`,
      },
      {
        question: "Practice: when does work belong on a queue rather than the request path?",
        answer: `Practice solution: whenever the response does not need its result — email, renders, exports, syncs, provider callbacks. Enqueue with a 202 and job id, scale workers on depth, retry with backoff behind idempotency keys, and dead-letter the poison. Request latency falls to enqueue cost and retries stop corrupting the interactive path.`,
      },
      {
        question: "Practice: what does a modular monolith buy before any service extraction?",
        answer: `Practice solution: enforced module boundaries with one deployable — independent change inside, no network tax, ordinary transactions across modules. Extraction to services then happens per capability when independent scaling or team autonomy pays for timeouts, retries, versioned payloads, and cross-hop observability. Splitting by technical layer instead manufactures a distributed monolith.`,
      },
      {
        question: "Practice: the load test used closed-loop virtual users. Why might results flatter a saturated system?",
        answer: `Practice solution: coordinated omission. Closed-loop users wait for responses, so offered load silently drops exactly when the system queues, hiding the delay users would feel from fixed arrival streams. Arrival-rate models keep offered load honest regardless of latency, which is what capacity proof requires.`,
      },
    ],
    cheat: [
      "Percentiles p50 p95 p99 per route; averages describe nobody and hide the tail.",
      "Little's Law: concurrency equals throughput times latency; size by the product.",
      "Trace first, flamegraph second, query totals third; fix the dominating span.",
      "N+1 dies by joins, batching, projection; indexes match filter plus sort.",
      "Rank SQL by calls times mean; EXPLAIN ANALYZE on real volume decides.",
      "Pooler in transaction mode; replicas times pool fits a written budget.",
      "Staleness budgets sum across layers; private data never in shared caches.",
      "Singleflight and stale-while-revalidate absorb expiry stampedes.",
      "Queues for everything the response does not need; 202, retries, DLQ, idempotency.",
      "Stateless instances scale; sessions, uploads, limits live in shared systems.",
      "Load, stress, spike, soak answer different questions; arrival-rate honesty.",
      "Autoscale below the knee at about sixty percent; modular monolith before services.",
    ],
    recap: `Performance and scaling are one evidence loop: distributions describe users honestly, Little's Law converts rate and latency into concurrency budgets, traces and query totals name the dominating cost, and the fixes proceed in order — indexes and query shape, pooled connections, deliberate cache tiers with summed staleness budgets, queues off the request path, stateless replicas behind health-checked balancing, and load tests that locate the knee so autoscaling arms below it. Splitting into services is the last step of that ladder, taken per business capability when independence pays the network tax. Measure, change one variable, re-measure: the loop is the lesson.`,
    code: {
      title: "Find the queries that own the database",
      language: "sql",
      code: `SELECT query,
       calls,
       round(mean_exec_time::numeric, 2) AS mean_ms,
       round((mean_exec_time * calls)::numeric, 2) AS total_ms
FROM pg_stat_statements
ORDER BY mean_exec_time * calls DESC
LIMIT 10;`,
      explanation: `Ranking by total time surfaces both the expensive-rare and the mediocre-million-calls patterns. Each row is a candidate for an index, a rewrite, a batch, or a cache tier, verified afterward with EXPLAIN ANALYZE on representative data.`,
    },
    diagram: {
      title: "From arrival to saturated resource",
      caption: "Load balancers distribute; budgets and knees decide survival.",
      mermaid: `flowchart LR
 A[Arrivals] --> LB[Load balancer]
 LB --> S1[Stateless API]
 LB --> S2[Stateless API]
 S1 --> POOL[Pooler]
 S2 --> POOL
 POOL --> DB[(Database)]`,
    },
  },
  "web-dev-production-engineering-core-web-vitals-and-real-user-monitoring": {
    intro: `Imagine judging a restaurant only by tasting one dish cooked by the chef on a quiet Tuesday, at the pass, on the best equipment in the building. That is lab performance testing, and it systematically lies about the Friday-night experience of a tired phone on a slow train. Core Web Vitals replaced that tasting with diners' own reports: Largest Contentful Paint measures how fast the main content appears, Interaction to Next Paint measures how responsive the page feels when touched, and Cumulative Layout Shift measures how much the page moves under the reader's eyes.

Real-user monitoring, RUM, collects those reports from actual visits, and the Chrome UX Report, CrUX, publishes the same field truth in anonymised form. This lesson teaches the three metrics to their exact thresholds and phases, the attribution APIs that name the guilty element or frame, and the concrete budgets and fixes that move field numbers: hero media discipline, long-task splitting, layout reservation, third-party audits, and CI gates that stop regressions at merge time. The governing habit is field-first: lab tools diagnose possibilities, field percentiles at the seventy-fifth rank prove experiences, and every fix is verified on the devices and networks users actually have.`,
    prereq: `Recall Performance and Scaling for distributions, bottlenecks, and caching tiers, and Observability and Reliability for field telemetry and sampling discipline. The single idea is that lab results and field results answer different questions, so budgets must attach to real user percentiles. If largest contentful paint phases, interaction latency, or layout shift mechanics are unfamiliar, revisit Performance and Scaling first, because this lesson measures the browser experience that chapter deliberately left to later.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| LCP | Largest Contentful Paint — preload hero, fast TTFB | Never lazy-load hero image |
| INP | Interaction to Next Paint — break up > 50 ms long tasks | Use \`useTransition\` / yield |
| CLS | Cumulative Layout Shift — reserve \`width\`/\`height\` & font fallback | Never inject banners above content |`,
    foundations: `Core Web Vitals are assessed at the seventy-fifth percentile of real-user field data per page or origin, mobile and desktop separately. Largest Contentful Paint, LCP, is the time from navigation start until the largest content element in the viewport finishes rendering — usually the hero image or headline: good is at or under 2.5 seconds, needs improvement up to 4.0 seconds, poor beyond. Its phases are time to first byte (TTFB, good at or under 0.8 seconds), resource load delay, resource load duration, and element render delay, and each phase points at a different fix.

Interaction to Next Paint, INP, replaced First Input Delay in March 2024 because FID measured only the first interaction's input delay while ignoring processing and rendering; INP examines every interaction across the visit, takes the worst value — with samples near the ninety-eighth percentile in the underlying algorithm for long visits — and measures input delay plus processing time plus presentation until the next frame paints: good is at or under 200 milliseconds, poor beyond 500. Cumulative Layout Shift, CLS, sums unexpected shift scores: each shift scores the impacted fraction of the viewport multiplied by the distance fraction moved, session windows cap accumulation at five seconds with one-second gaps, shifts within five hundred milliseconds of user input are excluded as expected, good is at or under 0.1 and poor beyond 0.25. Supporting metrics include TTFB and First Contentful Paint (good at or under 1.8 seconds).

Field sources are CrUX, Google's anonymised Chrome dataset over a rolling twenty-eight days; RUM beacons from your own pages via the web-vitals library; and lab tools — Lighthouse with simulated throttling on a Moto G-class profile, performance traces, and attribution APIs that name the CLS source element, the LCP element, and long animation frames over fifty milliseconds.`,
    concepts: [
      {
        title: "Start here: LCP is one element's journey through four phases",
        body: `The page is not loaded when the spinner stops; it is loaded, for LCP purposes, when its largest visible element paints. Usually that is the hero image, sometimes the headline text block, and the entry records which element and why. The four phases assign the work.

TTFB is server and network time to first byte — fix with edge caching, dehydration of blocking work, and database speed. Resource load delay is the gap before the browser starts fetching the LCP resource — fix with fetchpriority high, preload links, and preconnect hints so the hero wins the early bandwidth instead of competing with trackers. Resource load duration is transfer time — fix with responsive sizing, modern formats such as AVIF or WebP, compression, and CDN delivery close to users.

Element render delay is time from downloaded to painted — CSS blocking the hero, late font swaps, and main-thread contention live here. A four-second mobile LCP typically decomposes into a nine-hundred-millisecond TTFB, a lazy hero starting late, a multi-megabyte original resized by CSS, and fonts blocking text. Each phase has an owner and a budget line, which is why the fix list reads as engineering rather than hope.

The hero byte budget for mobile templates — one hundred fifty kilobytes is a sane team starting point — makes the duration phase enforceable in CI.`,
      },
      {
        title: "INP is the whole conversation: input delay, processing, presentation",
        body: `INP starts when the user taps, clicks, or presses a key and ends when the browser paints the result of that interaction. Three phases price it. Input delay is queueing before handlers run — a long task already occupying the main thread makes every tap wait its turn.

Processing time is your handler's work: reading hidden DOM, recomputing large lists, running analytics synchronously. Presentation delay is style, layout, and paint after handlers finish — the frame the user actually perceives. The metric takes the worst interaction of the visit, so one catastrophic handler among forty snappy ones defines the score, which is exactly how users remember pages: by the tap that froze.

Long animation frames, LoAF entries over fifty milliseconds, attribute blocking scripts in traces. The fixes map to phases: split long tasks with scheduler yields and time-slicing, defer and code-split non-critical bundles, lazy-load heavy components behind skeletons until their tab or modal opens, debounce and throttle chatty handlers, memoise row rendering, keep handlers tiny, and audit third parties — tag managers and chat widgets are frequent INP owners on marketing pages. Hydration storms in framework apps are the same shape in disguise: the page paints fast, then cannot respond while client code rebuilds the tree.

Target every interaction under two hundred milliseconds at p75, and treat any single handler over one hundred milliseconds of work as a design review.

\`\`\`widget
{"kind":"deploypipeline","preset":"cwv"}
\`\`\`

**Try it.** Review the p75 field budgets (LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.10) and why Real-User Monitoring beats a single desktop Lighthouse run.`,
      },
      {
        title: "CLS is broken promises about where things are",
        body: `Layout shift happens when visible content moves between frames without user input: the user aims at the checkout button, an image arrives, the button drops forty pixels, and the tap lands on an advertisement. Each shift scores impacted fraction multiplied by distance fraction, session windows accumulate those scores with five-second caps, and shifts shortly after genuine input are excluded because the user caused the movement. The usual offenders are unreserved media — images, videos, embeds, and ad slots without dimensions — late-injected banners above existing content, web fonts swapping from fallback metrics into different line heights, and async widgets that insert themselves mid-page.

The Layout Instability attribution data names the source elements, converting general layout into a punch list: reserve aspect-ratio boxes matching intrinsic media ratios, give embeds fixed-height skeletons holding their final footprint, stack cookie and announcement bars with reserved space or dock them at edges that overlay rather than push, and tune font fallbacks with size-adjust and ascent overrides until swap reflow vanishes. Animations should use transform and opacity, which do not shift layout at all. Budgets make the discipline permanent: every new component template ships with reserved dimensions reviewed like accessibility, and CLS regressions alert from field data because lab runs miss the ad slots that only sometimes fill.`,
      },
      {
        title: "RUM done honestly: beacons, sampling, dimensions, and p75 or it did not happen",
        body: `RUM instrumentation reports each metric per page view as it finalises, shipped with sendBeacon at page hide where available and a keepalive fetch otherwise, because closing a tab discards ordinary requests. The web-vitals library supplies LCP, INP, CLS, and TTFB with attribution fields attached. Dimensions turn raw beacons into decisions: route template, device class, connection type, geography, new versus returning cohort, and consent state where law requires it.

Sampling at ten to twenty percent of traffic usually suffices for percentile stability on popular properties; rare critical routes may keep one hundred percent. Aggregation is by seventy-fifth percentile per route per segment per day — never site-wide averages, which blend the fast homepage with the suffering checkout and report a healthy fiction. Alerting fires when a route's p75 crosses the good threshold, or degrades more than roughly twenty percent week over week, persisting across enough traffic to be real.

CrUX and Search Console provide the external check: twenty-eight-day field data, lagged and origin-or-page grouped, against which your RUM should roughly agree; divergence means instrumentation bugs, usually duplicate beacons or missing page-hide flushes. Business correlation closes the loop for stakeholders: conversion by LCP bucket turns milliseconds into money and funds the next optimisation sprint.`,
      },
      {
        title: "Lab versus field: each tool answers a different question",
        body: `Lighthouse and trace recordings answer can this page be fast, under simulated Moto G-class CPU and network throttling: they reproduce regressions deterministically, name network chains and long tasks, and belong in CI as merge gates. They cannot answer is it fast for users, because lab profiles miss real cache states, real device diversity, real third-party personalisation, and the long tail of geographies. Field data answers the second question and only the second.

The workflow that respects both: field p75 identifies the suffering route and segment; lab traces on that route reproduce candidate causes under controlled throttling; fixes verify in lab for mechanism, then in field for truth over the following weeks. Search architecture panels mirror this split — lab scores for developers, field status for search outcomes. The trap is optimising the lab score into a different product: deferring everything until interaction scores improve while LCP starves, or chasing a perfect hundred on hardware no user owns.

Budgets belong to field percentiles with lab gates as tripwires, and the roadmap reads field-first: rank routes by user volume multiplied by threshold distance, fix the top metric per route, verify, repeat. Performance budgets in CI — bundle kilobytes, image bytes, third-party origins — are lab-side fences keeping field regressions from being authored at all.`,
      },
      {
        title: "Budgets and CI gates: making regressions somebody's red build",
        body: `A budget that lives in a wiki decays; a budget in CI blocks merges. The concrete starting table this lesson recommends most teams adapt: LCP element at or under one hundred fifty kilobytes on mobile templates; initial JavaScript at or under two hundred kilobytes gzip; fonts at or under one hundred kilobytes total in subset woff2 files, four files maximum; third parties at or under two origins and one hundred kilobytes; no long task over fifty milliseconds attributable to first-party code on the critical interaction paths; every media element carrying reserved dimensions with zero known unreserved templates. Lighthouse CI asserts lab thresholds on key routes and fails the build on regression beyond tolerance; bundle analysers fail on size deltas; a template lint rejects image elements without dimensions.

Budgets are reviewed quarterly against field data — tightening where field passes with margin, investigating where a budget blocks legitimate product needs with an explicit waiver and expiry. The cultural point matters as much as the numbers: performance regressions introduced by feature work are ordinary defects with ordinary handling — the red build names the change, the author fixes or waives with an owner, and nobody discovers three months later that conversion dipped because a hero video grew.`,
      },
      {
        title: "Third parties, fonts, and media: the usual suspects with receipts",
        body: `Attribution data converges on the same suspects across properties. Fonts: block rendering is the worst pattern — font-display swap with preloaded, subsetted woff2 files and tuned fallbacks keeps text visible and stable; self-hosting removes a DNS and connection hop where contracts allow. Media: the hero original uploaded from a camera at four megabytes and resized by CSS is the single most common LCP failure; responsive candidates with width descriptors and DPR-aware sizes attributes, served from a CDN with format negotiation, reduce it to the budget.

Lazy loading belongs below the fold and never on the LCP candidate, which needs fetchpriority high and eager loading. Third parties: every tag is INP risk and privacy risk; inventory them with owners, load the optional ones after interaction or consent, sandbox embeds in fixed-size containers, and delete the forgotten marketing pixels quarterly — properties routinely shed a third of their third-party weight in one audit. Framework costs count too: hydration of below-fold components, chart libraries on tab mount, and editor bundles in admin routes all present as INP or long-task findings with names attached.

The audit habit is the deliverable: attribution first, suspect second, fix third, field verification always.

> **Common traps.** Celebrating a 100 Lighthouse score on localhost while real Indian/mobile users on 4G suffer 4.8 s LCP and 420 ms INP in CrUX field data.

**Quick self-check.** What is the difference between lab data (Lighthouse) and field data (CrUX / RUM), and which one actually reflects user experience?`,
      },
    ],
    worked: [
      {
        title: "Read a field p75 and name the phases to attack",
        body: `Mobile field data for the pricing page reads LCP p75 at 3.0 seconds: needs improvement, drifting toward poor. Sampled LCP entries name the hero image as the element, already resized to 118 kilobytes, and the phase split inside a representative 3.0-second visit is roughly: TTFB 600 milliseconds against an 800 budget, load delay 900 milliseconds because a tracker competed ahead of the image for early bandwidth, load duration 1000 milliseconds on a slow connection, and render delay 500 milliseconds behind hero-band CSS. The fix order writes itself from the phases: fetchpriority high plus preconnect for the image to kill load delay, edge-cache the HTML shell to widen the TTFB margin, and prune render-blocking CSS for the hero band. Runnable miniature: const lcp1 = [1.8, 2.1, 2.4, 2.9, 3.4, 1.9, 2.2, 4.1, 2.6, 3.0]; const sorted1 = [...lcp1].sort((a, b) => a - b); const p75_1 = sorted1[Math.ceil(0.75 * sorted1.length) - 1]; console.log("LCP p75: " + p75_1); console.log("verdict: " + (p75_1 <= 2.5 ? "good" : p75_1 <= 4.0 ? "needs improvement" : "poor"));`,
      },
      {
        title: "Find the worst interaction hiding among good ones",
        body: `The reports tab averages fine, yet users call it laggy. Interaction samples show most taps under one hundred twenty milliseconds and one tab-open interaction at four hundred eighty: INP takes the worst, so the tab defines the score. LoAF attribution shows a chart library hydrating on tab mount plus a handler reading hidden DOM.

Lazy-loading the chart behind a skeleton, yielding during handler work, virtualising the table, and memoising rows brings the worst interaction under two hundred. Runnable miniature: const interactions2 = [{ type: "click", ms: 80 }, { type: "tab-open", ms: 480 }, { type: "key", ms: 120 }]; const worst2 = interactions2.reduce((a, b) => (b.ms > a.ms ? b : a), interactions2[0]); console.log("worst: " + worst2.type + " " + worst2.ms + "ms"); console.log("passes good INP: " + (worst2.ms <= 200));`,
      },
      {
        title: "Zero out CLS with attribution, not vibes",
        body: `The blog route shows CLS p75 at 0.31. Shift attribution names a late newsletter embed contributing most of the score and unsized hero images behind it. The embed gets a fixed-height container holding its final footprint with a skeleton inside; every image gains aspect-ratio boxes from intrinsic dimensions; avatar circles get fixed sizes.

Shifts within five hundred milliseconds of input are excluded from the score by definition, so the remaining budget is spent only on unreserved space — after the fix, twenty-eight days of field data show p75 at 0.02. Runnable miniature: const shifts3 = [{ value: 0.12, recentInput: false }, { value: 0.08, recentInput: true }, { value: 0.05, recentInput: false }]; const cls3 = shifts3.filter((s) => !s.recentInput).reduce((a, s) => a + s.value, 0); console.log("CLS: " + cls3.toFixed(2)); console.log("verdict: " + (cls3 <= 0.1 ? "good" : "needs work"));`,
      },
      {
        title: "Enforce a starter budget table in CI",
        body: `The proposed template ships a two-hundred-ten kilobyte JavaScript bundle against a two-hundred budget; the check names the offender instead of averaging it away. Waivers exist for legitimate launches: named owner, justification, expiry date, and a filed optimisation ticket — an unwaived red build is the normal path. Runnable miniature: const sizes4 = { heroKb: 118, jsKb: 210, fontsKb: 96 }; const limits4 = { heroKb: 150, jsKb: 200, fontsKb: 120 }; const over4 = Object.keys(sizes4).filter((k) => sizes4[k] > limits4[k]); console.log("over budget: " + (over4.length ? over4.join(", ") : "none"));`,
      },
      {
        title: "Ship the beacon so page-hide does not eat the data",
        body: `The transport choice is small and consequential: sendBeacon survives tab close, fetch with keepalive is the fallback, and ordinary fetch at unload is discarded by the browser often enough to bias field data toward long sessions. The RUM layer queues metric callbacks, flushes on visibility-hidden, and stamps route and device dimensions at collection time rather than at aggregation. Runnable miniature: function chooseTransport5(hasBeacon) { return hasBeacon ? "sendBeacon" : "fetch-keepalive"; } console.log(chooseTransport5(true)); console.log(chooseTransport5(false)); console.log("flush on: visibility-hidden and pagehide");`,
      },
    ],
    exam: [
      {
        question: "Practice: why did INP replace FID as a Core Web Vital?",
        answer: `Practice solution: FID measured only input delay of the first interaction and ignored handler processing and rendering, so a page could pass FID and still freeze on every later tap. INP evaluates interactions across the visit and takes the worst, pricing all three phases users feel: delay, processing, and presentation. It closes the blind spot where the first tap was fine and the fortieth locked the page.`,
      },
      {
        question: "Practice: LCP p75 is 3.0 seconds with a fast TTFB. Which phases remain?",
        answer: `Practice solution: load delay, load duration, and render delay. With the server answering quickly, the hero resource either starts late (priority and discovery), transfers slowly (size and format), or paints late (CSS blocking and main-thread contention). The LCP entry phases name the split; fixes attach to whichever phase dominates rather than to generic speed.`,
      },
      {
        question: "Practice: lab Lighthouse is green; field p75 fails INP. Explain without contradiction.",
        answer: `Practice solution: they measure different worlds. Lab runs a throttled profile with deterministic journeys and warm caches, missing real device diversity, third-party personalisation, and worst-interaction tails. Field INP across real visits catches the one heavy interaction lab script never performed. Lab proves capability and gates regressions; field percentiles prove experience.`,
      },
      {
        question: "Practice: a shift happens 200 milliseconds after a tap. Does it count toward CLS?",
        answer: `Practice solution: no — shifts within five hundred milliseconds of user input are excluded as expected movement the user caused, such as an accordion opening. CLS accumulates only unexpected shifts outside input windows, sessionised into five-second windows. The exclusion exists so responsive interfaces are not punished for reacting.`,
      },
      {
        question: "Practice: what single pattern fixes most image-driven CLS and most LCP delay together?",
        answer: `Practice solution: reserved, prioritised media. Width and height attributes or CSS aspect-ratio reserve the box before bytes arrive, killing shift; for the LCP candidate, fetchpriority high with eager loading and responsive sizes starts the right bytes early. Dimensions for stability, priority for speed — both are template-level decisions, not per-page heroics.`,
      },
    ],
    cheat: [
      "LCP good 2.5s, INP good 200ms, CLS good 0.1 — all p75 field, mobile separate.",
      "Poor lines: LCP over 4.0s, INP over 500ms, CLS over 0.25; TTFB good 0.8s.",
      "LCP phases: TTFB, load delay, load duration, render delay — fix the dominant one.",
      "Hero budget mobile: about 150KB, responsive AVIF or WebP, fetchpriority high.",
      "INP takes the worst interaction: input delay, processing, presentation together.",
      "Split long tasks over 50ms, defer, code-split, debounce, audit third parties.",
      "CLS: reserve dimensions and skeletons; input-adjacent shifts excluded by rules.",
      "Fonts: subset woff2, swap display, tuned fallbacks, preload critical faces only.",
      "RUM: sendBeacon at page hide, dimensions stamped, p75 per route per segment.",
      "CrUX is 28-day anonymised field truth; RUM should roughly agree with it.",
      "Lab gates merges, field proves outcomes; never optimise one into the other.",
      "CI budgets: JS, hero bytes, fonts, origins — waivers owned and expiring.",
    ],
    recap: `Core Web Vitals convert performance into user outcomes measured in the field: LCP prices the main content's journey through TTFB, discovery, transfer, and paint; INP prices the worst interaction's full delay-processing-presentation arc; CLS prices broken spatial promises outside input windows. Attribution APIs name the element, frame, or script in each case, budgets and CI gates prevent regressions at authoring time, and RUM at the seventy-fifth percentile verifies fixes on the devices users own. Taste the Friday-night service, not the Tuesday rehearsal — then fix what the diners reported.`,
    code: {
      title: "Report the three vitals with a resilient transport",
      language: "javascript",
      code: `import { onCLS, onINP, onLCP, onTTFB } from "web-vitals";
function sendMetric(metric) {
  const body = JSON.stringify({
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    route: location.pathname
  });
  if (navigator.sendBeacon) {
    navigator.sendBeacon("/rum", body);
  } else {
    fetch("/rum", { method: "POST", body: body, keepalive: true });
  }
}
onCLS(sendMetric);
onINP(sendMetric);
onLCP(sendMetric);
onTTFB(sendMetric);`,
      explanation: `Each callback fires as its metric finalises, carrying attribution data the library attaches. sendBeacon survives page hide where available and keepalive fetch covers the rest; route is stamped here so aggregation needs no URL parsing later.`,
    },
    diagram: {
      title: "Field truth over lab rehearsal",
      caption: "Lab finds causes; field percentiles prove cures.",
      mermaid: `flowchart TD
 F[Field p75 by route] --> A[Attribution names culprit]
 A --> L[Lab trace reproduces]
 L --> X[Fix ships]
 X --> F`,
    },
  },
  "web-dev-production-engineering-incident-management-and-postmortems": {
    intro: `Imagine a hospital emergency room that treats every stubbed toe as a code blue, or the reverse — a major trauma handled by whoever happens to walk past. Both fail the same way: no shared language for severity, no rehearsed roles, and lessons learned at full price every single time. Incident management is that shared language for software operations: pre-agreed severity levels, a declaration ritual, mitigation before root-cause archaeology, separated roles for deciding, fixing, and recording, communication on a cadence rather than on courage, and blameless postmortems whose action items ship and verify.

The metrics are equally unforgiving — mean time to detect, to acknowledge, and to restore — because what gets timed gets improved. This lesson builds the whole operating contract: on-call rotations that do not rot morale, status communication that respects users, runbooks that survive 3 a.m., game days that rehearse failure while it is free, and the prevention ladder that demotes root causes from recurring characters to solved classes. Outages are tuition; this discipline is how an organisation graduates instead of repeating the expensive semester.`,
    prereq: `Recall Observability and Reliability for service objectives, symptom alerts, and runbooks, and CI CD and Release Engineering for rehearsed rollback. The single idea is mitigation before archaeology: declare severity, stabilise users, then investigate cause with evidence preserved. If alert ownership, error budgets, or timeline reconstruction is unfamiliar, return to Observability and Reliability first, because incident roles and cadence here assume signals already worth acting on.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Mitigate first | Rollback or shed load BEFORE root-causing | Stop user bleeding in minutes |
| Clear roles | Incident Commander + Comms Lead + Technical Investigators | One voice on status page |
| Blameless RCA | Ask "how did the system allow this?" not "who messed up?" | Turn lessons into guardrails |`,
    foundations: `Severity is pre-agreed impact language, calibrated before anyone is tired. SEV1 is customer-facing total outage, data loss, or corruption: all normal work stops, leadership is notified, updates flow every fifteen to thirty minutes. SEV2 is major degradation — a core flow down for a cohort, elevated errors with a workaround path: the primary and secondary are paged, a mitigation decision is due within about thirty minutes, updates hourly.

SEV3 is minor or limited impact handled as staffed operational work. Roles separate under stress: the incident commander coordinates, decides, and paces; operations engineers work the keyboard; a scribe keeps the timestamped timeline the postmortem will later teach from; a communications lead owns status page and stakeholder updates. The lifecycle runs detect from alerting or synthetic checks, declare with severity and roles, mitigate first — rollback, failover, flag kill, load shedding — restore service, communicate throughout, then review within days with tracked actions.

Time metrics measure the machine: MTTD, mean time to detect; MTTA, mean time to acknowledge; MTTR, mean time to restore. Reliability objectives from the observability lesson govern risk appetite: error budgets decide when feature velocity pauses for hardening. Tools are commodities — paging services, status pages, war-room channels — while the contract is the differentiator: anyone may declare, the SEV1 commander is pre-authorised to roll back, and closing an incident requires verified service health plus user-facing confirmation, not merely a graph that turned green.`,
    concepts: [
      {
        title: "Start here: declare early, downgrade freely, mitigate before archaeology",
        body: `The first five minutes of an incident decide its cost curve. The deploy-correlation question — what changed in the last hour — is asked immediately, because suspect changes are rolled back while evidence is still warm. Mitigation precedes root cause by design: revert the deploy, fail over to the replica, disable the flag, shed the load.

Analysis happens after users are safe, using the logs and traces the mitigation preserved. Severity inflation and deflation are symmetric diseases: calling every stubbed toe SEV2 burns the rotation into learned helplessness, calling real outages SEV3 trains apathy and delays the cavalry. Calibration happens in review, comparing declarations against user impact measured afterward.

The commander holds pre-authorised rollback power at SEV1 precisely because permission-seeking at minute ten spends trust. Declaring is cheap and reversible — downgrade after assessment with a note — while late declaration is expensive and irreversible, because every minute of undeclared degradation is a minute nobody mitigated. The drill that encodes all of this is boring on purpose: the same first ten minutes, practised quarterly, until tired humans execute them without invention.`,
      },
      {
        title: "Roles that survive stress: commander, hands, scribe, and voice",
        body: `Under load, one person cannot decide, type, remember, and broadcast. The incident commander owns the room: severity, assignments, decision deadlines, and the repeat-back of every consequential choice. Operations engineers own the systems: hands on dashboards, rollbacks, and failovers, reporting findings in short factual bursts.

The scribe owns the timeline: timestamped decisions, hypotheses tested, and evidence links, captured as events happen because post-incident memory edits itself within hours. The communications lead owns the outside: status page within ten minutes of a SEV1 or SEV2 declaration, internal stakeholder updates, support-team scripting, and customer messaging that states impact and next update time without speculating about causes nobody has proven. Role separation prevents the classic failure where the best debugger tunnels into a terminal for an hour while nobody tells users anything.

Rotations need the same care: primary and secondary, seven-day cycles with a written handoff of open incidents and fragile areas, escalation after five unacknowledged minutes, compensatory rest after night pages, and a sustainable rotation size — six engineers is a common floor — because an on-call system that consumes its people produces resignations, not reliability. No solo Friday deploys is a policy that has saved more weekends than any monitoring tool.

\`\`\`widget
{"kind":"observability","preset":"slo"}
\`\`\`

**Try it.** Use the error-budget lens to prioritize post-incident action items that prevent recurrence rather than blaming individuals.`,
      },
      {
        title: "Communication cadence: silence reads as abandonment",
        body: `Users tolerate outages they are informed about and punish silence they are not. The cadence is therefore mechanical: an update every fifteen to thirty minutes during SEV1 even when the content is still investigating, every hour at SEV2, each message stating what is affected, what is being done, and when the next update lands. The status page is the public record, timestamped and factual; internal channels carry the operational detail; executives get the summary line — impact, scope, mitigation ETA, next update — rather than the terminal scroll.

Support teams receive the customer script before tickets arrive, not after. Speculation is banned from customer language: no ETAs invented to calm a room, no causes asserted before evidence, no minimising adjectives. Every communication is scribed, because the postmortem timeline doubles as the honest history for support, sales, and regulators.

Closing communication matters as much as opening it: the all-clear states impact duration, data integrity verdict, and where the public post-incident summary will appear. Organisations that communicate on cadence discover that perceived reliability rises even as raw incident counts stay flat — trust is a feature of the process, not of the failure rate.`,
      },
      {
        title: "Blameless postmortems that ship fixes: timelines, contributing conditions, verified actions",
        body: `A postmortem is an engineering artefact with a template, due within five business days for SEV1 and SEV2, and read by people who were not there. It opens with impact in user and business terms: who was affected, for how long, what data or revenue exposure resulted. The timeline follows from the scribe record: detection, declaration, mitigation decisions, restoration, each timestamped.

Contributing conditions replace the single-root-cause fiction: the config schema check covered staging only, the canary excluded config-only changes, the alert threshold normalised cohort errors away — a chain of conditions that made the failure possible and profitable to prevent. Five-whys honesty applied to systems rather than people: the pipeline let an unreviewed value through, not the deployer broke production. Action items carry an owner, a due date, a priority, and a verification step observed in production — five consecutive clean runs, a game day passing, the alert firing in drill — because closed means verified working, never asserted.

Blameless is not consequence-free theatre: individuals own their actions fully while the analysis targets the conditions that made the mistake available, since punishment teaches concealment and concealment guarantees recurrence. Recurrence of the same root cause is tracked as its own metric with a target of zero, reviewed at operations meetings until the actions demonstrably close.`,
      },
      {
        title: "Runbooks and game days: rehearsing failure while it is still free",
        body: `A runbook is the incident's first ten minutes written down in advance: symptom definition, confirming queries, mitigation levers in order, rollback commands with placeholders replaced by service names, escalation contacts, and the all-clear checks. It lives beside the alert that invokes it, linked from the page itself, and is edited after every incident that exposed a gap — runbook rot is measured by game-day performance, not by page views. Game days inject controlled failure on a schedule: kill the primary replica mid-load, exhaust a cache, break DNS resolution in staging, revoke a provider's credentials in a sandbox; measure detection, acknowledgement, and restoration against the live objectives; celebrate what worked publicly and file tickets for what broke.

The connection-storm that appears when a database fails over — every client retrying at once, exhausting the fresh primary — is exactly the class of lesson game days exist to teach cheaply, fixed afterward with backoff jitter and bounded pools. Chaos maturity graduates from game days to continuous experiments as automation earns trust. Between drills, synthetic checks watch the golden journeys — login, checkout, search — from outside, catching the failures internal health endpoints politely hide.

The cultural output matters most: failure becomes a rehearsed procedure the whole team can execute tired, which is the only form reliability takes at 3 a.m.`,
      },
      {
        title: "Prevention ladder: eliminate the class, detect faster, mitigate faster, then accept",
        body: `Prevention options order by leverage. Eliminating the class is strongest: the bug pattern becomes unrepresentable through framework guards, lint rules, schema checks in CI, or a type that cannot express the invalid state — config parity tests belong here, deleting categories of outage rather than instances. Detecting faster is next: better burn-rate alerts, synthetics on golden journeys, canary comparisons that catch cohort errors dashboards averaged away.

Mitigating faster follows: automated rollback triggers, kill switches on flags, runbooks with pre-authorised levers, bulkheads that contain blast radius. Accepting with policy is the honest remainder: documented limits, error-budget spending, insurance-shaped backups tested by restore. Recovery objectives frame the ladder: RPO bounds acceptable data loss, RTO bounds restoration time, and disaster-recovery strategies graduate from backup-and-restore through pilot light and warm standby to active-active multi-region only when the objectives and the budget genuinely demand them — a replica is availability, never a backup, since replication faithfully copies deletions and corruption too.

Each incident maps to exactly one rung with an owner and verification, and repeated mapping to lower rungs is itself a review finding. The metric that closes the loop is recurrence: the same contributing condition producing a second incident after its action item closed means the verification was theatrical, and the postmortem of the postmortem writes itself.`,
      },
      {
        title: "The human system: rotations, fatigue, and blamelessness as infrastructure",
        body: `On-call is a human system with software attached. Rotations of seven days with primary and secondary, written Sunday handoffs naming open incidents, known fragile areas, and scheduled risky changes, keep context transferable. Compensatory rest after night disruptions is policy, not favour; alert hygiene reviews monthly delete non-actionable pages — teams routinely cut over half their pages this way — because every useless page taxes the response to the real one.

Post-incident credit acknowledges the disrupted nights explicitly. Psychological safety is operational infrastructure: engineers who fear blame hide early signals, delay declarations, and sandbag postmortems into fiction, while blameless analysis surfaces the near-miss that would have been next quarter's outage. Leadership behaviour sets the weather — executives who ask what the system allowed learn real answers; executives who ask who shipped this learn silence.

Staffing follows a floor: rotations below roughly six people convert on-call into attrition, and the fix is hiring tempo or alert reduction, never exhortation. The deepest measure is declaration latency on small anomalies: when engineers declare SEV3s early and often without social cost, the organisation's detection apparatus is working at human timescale, which no tooling purchase replicates.

> **Common traps.** Spending 45 minutes debugging a broken release live in production instead of hitting Rollback in 2 minutes and investigating calmly in staging afterward.

**Quick self-check.** Why is a blameless postmortem operationally superior to blaming the engineer who ran the deploy?`,
      },
    ],
    worked: [
      {
        title: "Run a SEV2 checkout incident end to end",
        body: `At 14:02 the burn alert fires: checkout returns server errors for about ten percent of attempts, beginning two minutes after the 14:00 deploy. The commander declares SEV2, the scribe opens the timeline, and the pre-authorised rollback redeploys the previous artifact; errors normalise by 14:09. The status page updates at 14:07 and hourly after.

Next-day postmortem: a new currency-service flag defaulted on in production while CI validated staging config only; contributing conditions include config-only changes bypassing canary cohorts and per-cohort errors hiding in the aggregate alert. Actions with owners: production config-parity check in CI, canary coverage for config changes, cohort-aware alerting — each verified by drill or clean-run counts at the next operations review. Runnable miniature: function severity1(impact) { if (impact.dataLoss || impact.allUsersDown) return "SEV1"; if (impact.coreFlowDown || impact.errorRate > 0.05) return "SEV2"; return "SEV3"; } console.log(severity1({ coreFlowDown: true, errorRate: 0.2 })); console.log(severity1({ errorRate: 0.001 }));`,
      },
      {
        title: "Measure detection, acknowledgement, and restoration honestly",
        body: `The timeline timestamps are alert fired at zero, acknowledged at ninety seconds, service restored at nine minutes. MTTD is measured from user impact start — often before the first alert — which is why synthetics and burn alerts matter: the gap between impact and detection is unmitigated harm. MTTA exposes paging delivery and rotation health; MTTR exposes mitigation machinery.

A month of these three numbers, reviewed as trends, directs investment better than any single postmortem. Runnable miniature: const t2 = { impactStart: 0, alertAt: 75, ackAt: 165, restoredAt: 540 }; console.log("detect secs: " + (t2.alertAt - t2.impactStart)); console.log("ack secs after alert: " + (t2.ackAt - t2.alertAt)); console.log("restore secs from impact: " + (t2.restoredAt - t2.impactStart));`,
      },
      {
        title: "Write status updates on cadence, not on courage",
        body: `The update template carries four slots — impact, action, next update time, elapsed — filled even when the action slot honestly reads still investigating. The scribe timestamps each posting; the communications lead reads the previous update aloud before sending the next, catching contradictions while they are cheap. Runnable miniature: const elapsed3 = 12; const msg3 = "Investigating elevated checkout errors.

Rollback in progress. Next update in 15 minutes. Elapsed " + elapsed3 + " minutes."; console.log(msg3); console.log("has next-update promise: " + msg3.includes("Next update"));`,
      },
      {
        title: "Verify a postmortem action instead of closing it on assertion",
        body: `The action promises a production config-parity check in CI due on a fixed date; verification is five consecutive clean runs on the main branch plus one deliberate mismatch drill caught before deploy. The checker compares dates plainly so overdue actions surface in the operations review without anyone remembering them. Runnable miniature: const due4 = "2026-01-10"; const today4 = "2026-01-20"; const verifiedRuns4 = 5; const neededRuns4 = 5; console.log(Date.parse(today4) > Date.parse(due4) ? "OVERDUE" : "ON TRACK"); console.log("verification met: " + (verifiedRuns4 >= neededRuns4));`,
      },
      {
        title: "Track recurrence as the metric that grades the whole process",
        body: `Each postmortem records its contributing-condition class. When the same class — config drift, pool exhaustion, retry storms — appears again after its action closed, the review treats the closure as failed and reopens with a higher rung of the prevention ladder: from detection advice to class elimination. Runnable miniature: const classes5 = ["config-drift", "pool-leak", "config-drift"]; const repeated5 = classes5.filter((c) => c === "config-drift").length; console.log("config-drift incidents: " + repeated5); console.log("recurrence target met: " + (repeated5 <= 1));`,
      },
    ],
    exam: [
      {
        question: "Practice: why mitigate before root-causing, in one operational sentence?",
        answer: `Practice solution: every minute of degradation is user harm being measured, so restoring service by rollback, failover, or flag kill comes first and analysis follows on preserved evidence. Investigation sequenced before mitigation optimises curiosity at the expense of the people currently failing checkouts; the postmortem extracts the lesson afterward from data the mitigation protected.`,
      },
      {
        question: "Practice: a postmortem says the engineer deployed without checking. What is missing?",
        answer: `Practice solution: contributing conditions. The template must name what the system allowed — the missing parity check, the absent canary for config changes, the alert that normalised the cohort away — with actions that remove those conditions. Person-focused findings teach concealment and guarantee recurrence; condition-focused findings delete the class of mistake.`,
      },
      {
        question: "Practice: SEV1 rollback needs a vice president approval during the outage. Field diagnosis?",
        answer: `Practice solution: authority was not pre-delegated, so an operational decision waits on an organisational one while harm accumulates. SEV1 commanders hold pre-authorised rollback and mitigation levers exactly to remove hesitation from the critical path. Fix governance before the next incident: written authority matrix, rehearsed in game days.`,
      },
      {
        question: "Practice: the graph turned green, so the incident closed. What else must be true?",
        answer: `Practice solution: user journeys verified — synthetic checkout succeeding, error budget impact computed, data integrity checked for the window, and customer communication sent. Green infrastructure graphs have closed many incidents whose users were still failing through a downstream dependency. Closure requires the all-clear checks, not the colour of one panel.`,
      },
      {
        question: "Practice: same root cause, third incident this quarter, action items marked done twice. Verdict and next rung?",
        answer: `Practice solution: verification failure — done meant asserted, not observed. Reopen at a higher prevention rung: if detection advice failed twice, eliminate the class with a guard, a schema, or a framework constraint, verified by drill. Recurrence after closure is the metric that grades the postmortem process itself, and zero is the only honest target.`,
      },
    ],
    cheat: [
      "SEV1 all-hands, SEV2 paged pair, SEV3 staffed ticket; declare early, downgrade freely.",
      "Mitigate first: rollback pre-authorised at SEV1; root-cause after restoration.",
      "Commander decides, operators type, scribe timestamps, comms lead broadcasts.",
      "Status page within ten minutes; updates every 15 to 30 minutes at SEV1.",
      "Ask what changed in the first five minutes; correlation beats speculation.",
      "Postmortem within five business days: impact, timeline, conditions, actions.",
      "Blameless targets conditions; every action has owner, date, verification.",
      "Closed means observed working in production, never asserted in a ticket.",
      "Runbooks beside alerts; game days rehearse the exact failure classes.",
      "MTTD, MTTA, MTTR reviewed monthly as trends; detection gaps fund synthetics.",
      "Prevention ladder: eliminate class, detect faster, mitigate faster, accept.",
      "Replica is availability, never backup; RPO and RTO measured by restore drills.",
    ],
    recap: `Incident management is a rehearsed contract: severity language agreed in calm weather, roles separated so deciding, fixing, recording, and telling never collapse into one overloaded human, mitigation sequenced before archaeology, communication on a fixed cadence, and blameless postmortems whose actions are owned, dated, and verified in production. Runbooks and game days keep the first ten minutes executable while tired, the prevention ladder converts each outage into a deleted class of failure, and recurrence tracking grades the honesty of the whole loop. Tuition is unavoidable; repeating the same expensive semester is optional.`,
    code: {
      title: "Action-item gate: owner, date, and observable verification",
      language: "javascript",
      code: `function actionGate(item, today) {
  const hasOwner = Boolean(item.owner);
  const hasFutureDate = Date.parse(item.due) >= Date.parse(today);
  const verified = item.verifiedRuns >= item.requiredRuns;
  return { hasOwner: hasOwner, hasFutureDate: hasFutureDate, verified: verified, readyToClose: hasOwner && verified };
}
const item = { owner: "platform", due: "2026-02-01", verifiedRuns: 5, requiredRuns: 5 };
console.log(JSON.stringify(actionGate(item, "2026-01-20")));`,
      explanation: `The gate encodes the closure rule mechanically: named owner, a date that has not slipped into the past, and the required count of observed clean runs. Items failing the gate stay open in the operations review.`,
    },
    diagram: {
      title: "Incident lifecycle with learning attached",
      caption: "Restore first, then convert tuition into deleted failure classes.",
      mermaid: `flowchart LR
 D[Detect] --> DC[Declare SEV and roles]
 DC --> M[Mitigate and restore]
 M --> C[Communicate all-clear]
 C --> R[Postmortem actions]
 R --> V[Verify in production]`,
    },
  },
  "web-dev-production-engineering-cloud-cost-optimization": {
    intro: `Imagine a taxi meter running during every minute of a journey, including the minutes nobody is moving: that is a cloud bill under fixed provisioning, where capacity sized for Friday peak idles through Tuesday dawn while the meter insists on being paid. Cloud cost optimisation is the discipline of paying only for capacity in use — attributing every dollar to a service and owner, expressing spend in unit economics, right-sizing against measured utilisation, autoscaling to the real traffic curve, tiering storage by access age, fronting egress with caches, and buying discount commitments only for the verified baseline. The arithmetic is concrete enough to memorise the shape of: a NAT gateway in a typical US region costs about thirty-two dollars a month before a single byte moves, then forty-five thousandths of a dollar per gigabyte processed, with internet egress layered on top at roughly nine hundredths per gigabyte for the first tier.

This lesson teaches the hunt in order — visibility, unit metrics, waste deletion, shape tuning, discount primitives, and the cultural loop that keeps bills designed rather than discovered. The cheapest bill is the one never received, but it is engineered, measured, and reviewed like any other production system.`,
    prereq: `Recall Performance and Scaling for measured utilisation and bottleneck economics, Cloud Deployment for managed tiers and environment shapes, and Observability and Reliability for attribution-grade telemetry. The single idea is unit economics: spend follows measured demand per feature or request, not fixed provision sized for peak hopes. If right-sizing, autoscaling signals, or storage tiering is unfamiliar, revisit Performance and Scaling and Cloud Deployment first, because discounts and budgets here only make sense against measured curves.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Unit economics | Measure cost per 1,000 requests or per active user | Track trend alongside growth |
| Egress traps | CDN / Cloudflare R2 / same-AZ traffic cuts bandwidth bills 90% | Avoid cross-AZ chatty calls |
| Budget alerts | Set hard billing alerts at 50%, 80%, 100% | Prevents surprise weekend spikes |`,
    foundations: `Cost visibility comes first because unattributed spend is unowned spend. Every resource carries tags or labels — service, team, environment, cost centre — enforced at deploy time, and billing exports flow into a warehouse or cost explorer joined against those tags, producing per-service daily spend. Unit economics translate infrastructure into product language: dollars per thousand requests, per active user, per tenant, per processed job, trended monthly with explanations when lines move.

The pricing primitives repeat across vendors with different names. On-demand charges per hour or per invocation at list price. Commitments trade flexibility for discount: savings plans and reserved capacity reach roughly eighteen percent off for one-year no-upfront terms and up to the fifty-to-sixty percent region over three years on eligible compute, bought only against a baseline proven by ninety days of utilisation data.

Spot and preemptible capacity sells interruption risk at sixty to ninety percent off for batch work that checkpoints and retries. Storage tiers price access age: object storage standard runs near two point three cents per gigabyte-month in flagship US regions, infrequent access near one point two five cents, flexible archive tiers near a third of a cent, deep archive near a tenth of a cent — retrieval fees and request charges ride along, so tiering decisions use access patterns, not sticker prices alone. Network charges hide in three places: NAT gateway hourly plus per-gigabyte processing, internet egress per gigabyte with tiered rates, and cross-zone transfer per gigabyte each way — together routinely exceeding compute surprises.

Autoscaling parameters, lifecycle rules, and cache hit ratios are the engineering levers; the bill is their report card.`,
    concepts: [
      {
        title: "Start here: you cannot optimise what you cannot attribute",
        body: `The first week of any serious cost programme produces no savings and all the value: tags enforced on every resource at creation, billing exported daily, and a dashboard that answers what did this service cost yesterday per unit of work. Anomaly alerts compare daily spend against a thirty-day rolling baseline so a runaway loop, a misconfigured autoscaler, or a staging environment nobody remembered pages a human while it is still a rounding error. Engineers seeing their own service bill monthly change behaviour more cheaply than any mandate: the mystery invoice becomes a designed budget with an owner.

Unit metrics complete the translation — cost per thousand searches, per checkout, per active tenant — discussed in product reviews beside feature pricing, so a feature that doubles compute per user carries its margin arithmetic into the launch decision. The failure this prevents is the classic finance ambush: a five-figure surprise discovered in a quarterly review, investigated by archaeology, and fixed by blanket austerity that harms the wrong services. Attribution turns the hunt from folklore into a queue of measured waste items, each with an owner and a number attached.`,
      },
      {
        title: "Right-sizing and autoscaling: pay for the traffic curve you have",
        body: `Fixed fleets are priced for peak and rented through troughs. The utilisation evidence comes first: percentile CPU and memory per service over weeks, not averages on a quiet afternoon. A fleet whose p90 CPU sits under forty percent is carrying headroom it has never used; one-size-smaller instances, verified by load test against the knee, typically return thirty to fifty percent of compute with identical SLOs.

Autoscaling then shapes capacity to the curve: minimum instances set by the measured floor, maximum by load-tested proof, triggers on several signals — CPU, queue depth, latency — because CPU alone lies for IO-bound services, stabilisation windows preventing flap in both directions, and pre-scaling before known peaks such as launches and Monday-morning returns. Database instances right-size against their working set, analytics reads move to replicas or columnar syncs instead of enlarging the primary. The verification ritual is non-negotiable: load-test the smaller shape to the knee, watch the first real peak, and keep the rollback to the larger size one config away.

Savings claimed without the load test are how cost programmes manufacture outages, and the industry's incident reviews are decorated with downsizes nobody proved.

\`\`\`widget
{"kind":"observability","preset":"cost"}
\`\`\`

**Try it.** Review the top 3 real-world cloud bill drivers: egress/NAT bandwidth, idle over-provisioned compute, and high-cardinality telemetry.`,
      },
      {
        title: "Storage and egress economics: the quiet lines that eat the loud ones",
        body: `Storage bills accrue by gigabyte-months and by the access patterns nobody reviewed since launch. Lifecycle rules automate the descent: hot data stays standard-class for thirty days, cools to infrequent access, then archive tiers for the long tail — with retrieval pricing and minimum-duration fees checked against actual access logs before moving anything. Orphans accumulate in the seams: unattached volumes, expired snapshots kept forever, log buckets with infinite retention, container image layers pulled a hundred times a day.

Egress is usually larger: internet transfer out priced per gigabyte makes uncached media, uncompressed APIs, and cross-region chatter into the dominant line. The counters are architectural — CDN fronting for anything cacheable, compression on text payloads, data gravity kept in one region, and gateway endpoints for provider-internal services. The NAT pattern deserves its own arithmetic because it stacks: hourly charge per gateway, processing charge per gigabyte in both directions, plus standard egress when traffic leaves — an idle gateway pair costs roughly sixty-five dollars a month before bytes, and three terabytes processed adds about one hundred thirty-five dollars more, much of it avoidable when the destination is the provider's own object storage reachable through a free gateway endpoint.

Monthly zombie hunts — idle load balancers, unattached disks, forgotten dev databases running weekends — remain the highest-return ritual in the topic.`,
      },
      {
        title: "Discount primitives: buy the baseline, rent the spikes, spot the interruptible",
        body: `Commitments discount the floor, never the weather. The buying rule: measure steady-state utilisation over ninety days, commit only the proven baseline fraction — starting near half of steady state and growing coverage monthly — and leave spikes and growth on demand prices. Over-commitment wastes more than the discount gains, because unused commitment is prepaid capacity with a contract attached.

Savings plans cover flexible instance families across roles; reserved instances pin specific shapes; database commitments follow the same clock. Spot capacity inverts the logic for interruptible work: CI runners, media transcoding, batch analytics, and training jobs that checkpoint state and retry elsewhere accept sixty-to-ninety percent discounts with graceful drain on interruption notice. The engineering prerequisites are real: idempotent jobs, checkpointed progress, retry logic tested by deliberately killing spot capacity in drills.

Coverage and utilisation reports govern the monthly ritual — commitment coverage against the baseline, wastage reported as its own line — and the pair decides next month's purchases with data instead of sales optimism. The portfolio shape most teams converge on is unglamorous: committed baseline, on-demand spikes, spot batch, autoscaled everything else, and a staging estate that sleeps nights and weekends until a pull request wakes it.`,
      },
      {
        title: "Caching and efficiency as cost reduction with receipts",
        body: `Every cache hit is origin compute not purchased, so hit ratios are priced monthly like any other capacity line. A CDN absorbing public pages at the edge converts origin instances into smaller fleets; ETag and conditional requests turn repeat reads into near-empty responses; Redis hit rates map directly onto database headroom surrendered or deferred. Efficiency work pays the same currency with different plumbing: eliminating an N+1 that issued three hundred queries per request removes database CPU at the source, pagination replaces unbounded list endpoints whose payloads grow with the table, compression shrinks egress gigabytes, batch writes replace per-row chatter, and payload diet — fields requested, not select-star — cuts both compute and transfer.

Queue offload refuses to over-provision for rare peaks: the nightly report burst rents workers for minutes instead of inflating the always-on fleet. Serverless completes the pattern for spiky shapes, stopping idle spend entirely where invocation economics win. The deepest cut remains deletion: unused features still provision capacity, forgotten endpoints still serve scanners, and dead code paths still warm caches nobody reads.

Cost reviews therefore start with zombie hunts and hit-ratio reports before any pricing negotiation, because the cheapest capacity is the kind already paid for and sitting idle.`,
      },
      {
        title: "Budgets, forecasts, and the monthly ritual that keeps savings from decaying",
        body: `Savings decay. Traffic grows into freed headroom, new services launch untagged by accident, a commitment expires unnoticed, and within two quarters the bill re-inflates to the old line with better stories. The counter-ritual is a monthly cost review with three exhibits: unit metrics trended with explanations, the top waste items by owner and due date, and commitment coverage against the ninety-day baseline.

Forecast lines ride beside actuals so finance sees launches arriving as capacity plans rather than surprises; per-service budgets alert at seventy and ninety percent consumption with owners named in the alert. Tag enforcement is audited with the same seriousness as authentication — untagged spend is treated as a defect with a ticket, because every untagged resource is a future mystery invoice. The review also grades its own previous actions: the downsize that held through peak, the lifecycle rule that actually moved bytes, the spot migration whose retry rate stayed boring.

Cost work framed this way stops being austerity theatre after the first victory; it becomes ordinary engineering with a P and L visible, where performance improvements and bill reductions are frequently the same change described to two different audiences.`,
      },
      {
        title: "Allocation discipline: shared costs, showback, and tags with teeth",
        body: `Not every dollar has a natural owner. The NAT gateways, the VPC, the observability bill, and the platform team's clusters serve everyone, and unallocated shared costs quietly become unowned costs — the budget line nobody trims because nobody's dashboard shows it. The mature mechanics are allocation rules chosen in advance: shared network costs split by traffic share, observability by ingestion volume, platform capacity by service count weighted by size, each driver written down so allocation changes are policy decisions rather than monthly arguments.

Showback — reporting allocated costs to product and team leads without invoicing them internally — usually beats chargeback for behaviour change, because it preserves collaboration while making consumption visible; chargeback earns its place only where budgets must harden. Tags carry the system, so they need teeth: policy-as-code denies or quarantines untagged resources at creation, required tags include owner, service, environment, and an expiry or review date for ephemeral classes, and the monthly audit treats untagged spend as a defect with a named owner rather than a reporting gap. Development and preview resources carry TTL tags enforced by automated deletion, because the cheapest environment is the one that provably died after merge.

Allocation plus TTL plus showback turns cost from a finance surprise into an ordinary engineering input, reviewed beside reliability and performance with the same artefacts: trends, owners, due dates, and verified outcomes.

> **Common traps.** Tagging Prometheus metrics with unbounded values like \`user_id\` or \`request_id\` — exploding metric cardinality into millions of time series and tripling your observability bill overnight.

**Quick self-check.** Why can serving 10 TB of user images directly from AWS S3 cost 10× more than putting a CDN or zero-egress object store in front of it?`,
      },
    ],
    worked: [
      {
        title: "Find a third of the bill in week one, without touching production shape",
        body: `Tagging and a billing export produce the first honest map: two NAT gateways idling around sixty-six dollars a month hourly, three unattached two-terabyte volumes, a development database running twenty-four seven, workers at eighteen percent p90 CPU, and marketing egress with no CDN. The sequence matters: kill the orphans and schedule the dev database first, add the free gateway endpoints for object storage, right-size workers after a load test, and front the marketing site with a CDN. Monthly savings land near nineteen hundred dollars against a bill of roughly fifty-five hundred, with zero production SLO change. Runnable miniature: const natMonthly1 = 2 * 730 * 0.045 + 3000 * 0.045; const egressMonthly1 = 1200 * 0.09; console.log("NAT monthly: " + natMonthly1.toFixed(2)); console.log("egress monthly: " + egressMonthly1.toFixed(2)); console.log("combined: " + (natMonthly1 + egressMonthly1).toFixed(2));`,
      },
      {
        title: "Autoscale to the measured curve and bank the trough",
        body: `Ninety days of traffic show a weekday plateau roughly triple the overnight floor. The fixed fleet of four peak-sized instances becomes a policy: minimum two, maximum eight, triggers on CPU at sixty percent plus queue depth, five-minute downscale stabilisation so a lunch dip does not flap the fleet, pre-scale before the Monday return. Compute cost falls about forty percent; a load test to twice the recorded peak proves the ceiling path before the next campaign does. Runnable miniature: const fixedNodes2 = 4; const nodeHours2 = 730; const nodePrice2 = 0.12; const fixedCost2 = fixedNodes2 * nodeHours2 * nodePrice2; const assumedAvgNodes2 = 2.4; const autoscaledCost2 = assumedAvgNodes2 * nodeHours2 * nodePrice2; console.log("fixed monthly illustration: " + fixedCost2.toFixed(2)); console.log("autoscaled illustration: " + autoscaledCost2.toFixed(2)); console.log("illustrated saving percent: " + ((1 - autoscaledCost2 / fixedCost2) * 100).toFixed(0));`,
      },
      {
        title: "Tier ten terabytes of objects by access age, with retrieval honesty",
        body: `Access logs show most objects untouched after ninety days. Lifecycle rules move the cold majority to archive tiers: at illustrative flagship-region list prices the same ten terabytes cost about two hundred thirty dollars monthly in standard class, one hundred twenty-five infrequent, thirty-six in flexible archive, and under ten in deep archive — before retrieval fees, which the access log proves will be rare. The rule ships with a quarterly access audit because yesterday's cold data becomes audit season's hot set. Runnable miniature: const gb3 = 10000; const tiers3 = { standard: 0.023, infrequent: 0.0125, glacierFlexible: 0.0036, deepArchive: 0.00099 }; for (const name of Object.keys(tiers3)) { console.log(name + ": " + (gb3 * tiers3[name]).toFixed(2)); }`,
      },
      {
        title: "Buy commitment coverage against the proven baseline only",
        body: `Ninety days show a steady floor near forty-two hundred dollars of monthly on-demand compute inside a six-thousand-dollar average bill. Committing seventy percent would buy some spike; committing the floor fraction — starting around half the steady baseline and reviewing coverage monthly — banks the discount without prepaying growth. The coverage report next month decides whether to raise the commitment. Runnable miniature: const baseline4 = 4200; const averageBill4 = 6000; const coverage4 = (baseline4 / averageBill4) * 100; console.log("baseline share percent: " + coverage4.toFixed(0)); console.log("candidate commit at half of baseline: " + (baseline4 / 2));`,
      },
      {
        title: "Decide a downsize from percentiles, then prove it under load",
        body: `A service shows p90 CPU of twenty-two percent and p90 memory of thirty-eight across ninety days — headroom by both signals. One size smaller is load-tested to the knee; p95 latency holds, and the change ships behind the usual canary with the larger size one config away. Runnable miniature: const cpuP90_5 = 22; const memP90_5 = 38; const suggestion5 = (cpuP90_5 < 40 && memP90_5 < 55) ? "try one size smaller, load-test first" : "keep size"; console.log(suggestion5);`,
      },
    ],
    exam: [
      {
        question: "Practice: why do tags precede every other optimisation artefact?",
        answer: `Practice solution: optimisation targets are invisible without attribution; untagged spend has no owner, no unit metric, and no dashboard. Tag enforcement plus billing export converts the mystery invoice into per-service lines that engineers can be asked about. Every later technique — right-sizing, commitments, anomaly alerts — consumes that attribution as its input.`,
      },
      {
        question: "Practice: a NAT gateway bill is a third of the VPC section. Name the stacked charges and first fix.",
        answer: `Practice solution: hourly charge per gateway, per-gigabyte processing in both directions, plus standard egress for internet-bound traffic — an idle pair alone is roughly sixty-five dollars monthly in typical US pricing. First fix by destination: free gateway endpoints for provider object and table services remove their processing entirely, which is often the largest share; then audit what legitimately needs internet.`,
      },
      {
        question: "Practice: what evidence justifies a savings-plan commitment, and how much baseline?",
        answer: `Practice solution: ninety days of stable utilisation with a measured floor — p75 utilisation comfortably high through business hours and a steady overnight minimum. Commit only that floor, starting near half of it, and grow coverage monthly as the report proves steadiness. Spikes, launches, and growth stay on demand; over-committing prepays waste beyond the discount gained.`,
      },
      {
        question: "Practice: the team downscaled by averages and caused a peak outage. Which percentile discipline failed?",
        answer: `Practice solution: size decisions belong to high percentiles over long windows plus a load test to the knee. Averages blend troughs with peaks and certify headroom that the Monday peak instantly consumes. The p90 evidence, the knee test, and the canaried rollout are three separate gates; skipping all three scheduled the outage.`,
      },
      {
        question: "Practice: storage standard-class spend is triple the compute-adjacent lines. First diagnostic?",
        answer: `Practice solution: access-age distribution from logs, joined with retention requirements. Most estates discover a cold majority eligible for infrequent and archive tiers whose retrieval fees stay rare — but the diagnostic runs first because tiering hot data trades a storage discount for retrieval and latency pain. Lifecycle rules then automate the descent with quarterly audits.`,
      },
    ],
    cheat: [
      "Tags on everything at deploy; billing export daily; untagged spend is a defect.",
      "Unit economics: dollars per 1k requests, per user, per tenant — trend or explain.",
      "NAT stacks hourly plus processing plus egress; endpoints beat gateways for AWS services.",
      "Right-size on p90 evidence plus a load test to the knee, canaried rollout.",
      "Autoscale on CPU plus queue plus latency; stabilisation windows both directions.",
      "Storage lifecycle by access age; retrieval fees checked before tier moves.",
      "Commit only the proven ninety-day baseline; spot for checkpointable batch.",
      "CDN and compression for egress; data gravity in one region; private links.",
      "Cache hit ratios priced monthly; every hit is origin capacity not bought.",
      "Zombie hunt monthly: volumes, balancers, dev fleets, expired snapshots.",
      "Ninety-day baselines before discounts; coverage reviewed monthly, wastage reported.",
      "Staging sleeps nights and weekends; previews wake on demand and die on merge.",
    ],
    recap: `Cloud cost optimisation is engineering with the meter visible: attribute everything with tags, express spend as unit economics, delete zombies, right-size and autoscale against measured curves proven by load tests, tier storage by access age, route around stacked network charges with endpoints and CDNs, buy commitments only for the ninety-day baseline, spot the interruptible, and review the whole portfolio monthly because savings decay. The arithmetic is learnable and the instruments are boring — which is precisely why the bill becomes a designed budget instead of a quarterly ambush.`,
    code: {
      title: "Attribute spend by service and environment from the billing export",
      language: "sql",
      code: `SELECT service,
       environment,
       round(sum(cost)::numeric, 2) AS monthly_usd,
       round(sum(cost) / nullif(sum(requests), 0) * 1000, 4) AS usd_per_1k_requests
FROM billing_export
WHERE month = '2026-01'
GROUP BY service, environment
ORDER BY monthly_usd DESC;`,
      explanation: `The export joined with enforced tags yields the two numbers every review needs: absolute spend by owner and unit cost by service. Trending the second column is how growth is separated from waste.`,
    },
    diagram: {
      title: "The cost loop that keeps savings from decaying",
      caption: "Attribute, analyse, act, verify — monthly, with owners.",
      mermaid: `flowchart LR
 A[Attribute with tags] --> U[Unit economics]
 U --> W[Waste hunt and sizing]
 W --> D[Discounts on baseline]
 D --> V[Verify and budget alerts]
 V --> A`,
    },
  },
  "web-dev-production-engineering-observability-hands-on-logs-metrics-and-traces-end-to-end": {
    intro: `Imagine a hire car breakdown on a motorway: the dashboard light says the engine is unhappy, satellite history shows where the car travelled and where it slowed, and the onboard recorder lists the exact sensor readings in the minute before the light appeared. One instrument announces trouble, another summarises the journey, and the third preserves the sequence that explains it. Production debugging fails the same way when a team has only one of those instruments.

A log line says one request failed, a chart says latency rose, and neither can tell you which database query consumed the seconds. Observability hands-on means wiring those three instruments together for the same request, end to end: structured logs that record events with searchable fields, metrics that aggregate rate, errors, and duration over time, and traces that follow one request across services as linked spans. In this lesson you will instrument a checkout request, connect its trace identifier through a queue, read a RED dashboard without mistaking averages for user experience, follow a slow span to the database query responsible, and finish with an alert whose first click leads to the evidence needed for action.`,
    prereq: `Recall Observability and Reliability, especially the separation between logs, metrics, and traces, and Cloud Deployment, where health endpoints and environment values already exist in the running service. The single idea to carry forward is that no single instrument answers every question: aggregates reveal scope, events reveal detail, and traces reveal sequence. If the RED method, span parentage, or trace context propagation is unfamiliar, return to Observability and Reliability before working through the hands-on joins in this lesson, because every later step assumes those definitions.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Structured JSON logs | Log \`{ ts, level, traceId, userId, durationMs }\` | Never log passwords/tokens/PII |
| RED metrics | Rate · Errors · Duration (histograms: p50/p95/p99) | Averages hide tail latency |
| OpenTelemetry | Propagate \`traceparent\` header across every service & queue | Unifies logs + traces |`,
    foundations: `Define the three signals precisely before combining them. A log event is one immutable record of something that happened, carrying a timestamp (the instant, usually in UTC), a severity level (debug for developer detail, info for normal milestones, warn for recoverable abnormality, error for failed work), a human-readable message, and named fields whose values machines can filter on. A metric is a numeric measurement that is aggregated over a time window rather than stored as one story per event.

Counters only increase, gauges show current levels, and histograms bucket observations by duration boundaries so percentiles can be estimated. RED names the three questions asked per service and per operation: Rate, the requests per second, computed as count divided by window seconds; Errors, failed requests per second and their ratio, failures divided by total requests when the total is greater than zero; Duration, the latency distribution, reported by percentile, where p95 is the value at or below which 95 percent of observations fell. A trace is the path of one request as a tree of spans, where a span is one timed operation with an operation name, start and end times, a status, attributes such as endpoint and status code, and a parent span identifier that is empty only for the root span.

Whole-request identity travels as trace_id, conventionally 32 hexadecimal characters, with span_id conventionally 16 hexadecimal characters identifying the current span. Propagation carries them across boundaries in a traceparent header listing version, trace_id, span_id, and sampled flags. Cardinality is the number of distinct label combinations exposed; high-variety labels multiply stored series.

Assumptions: clocks are roughly synchronised, sampling may discard traces, and sensitive values are redacted. Edge cases: ratios need a nonzero total, sampled-out traces are absent, and clock skew can misplace children.`,
    concepts: [
      {
        title: "One request identifier turns three evidence stores into a single investigation",
        body: `Mental model: a case number stamped on every photograph, receipt, and witness statement from one incident lets an investigator assemble one story from separate files. Formal rule: generate or receive trace_id at the first boundary, include it as a field in every log event emitted while handling that request, attach the current span_id when relevant, and propagate both identifiers to every downstream call, queue message, and worker job created by that request. Derivation: a metric spike tells you an operation degraded during a window; filtering logs by the trace_ids sampled from that window then narrows thousands of routine events to the requests being examined; opening the matching trace shows where their time went.

Without the shared identifier, the same investigation depends on approximate timestamps and copied user or order values, both of which collide across unrelated requests. Trap: generating a fresh trace_id in each service produces beautifully structured logs that cannot be joined, and copying a customer identifier into every log field instead of a request identifier leaks personal data while still failing to distinguish two orders placed by the same customer in the same minute.`,
      },
      {
        title: "RED metrics reveal user pain at aggregate scale before individual events explain it",
        body: `Mental model: traffic counters, accident counts, and journey-time distributions on a motorway tell operators where trouble concentrates long before they inspect one vehicle. Formal rule: for each operation, chart rate as requests per second over a rolling window, errors as failures per second plus the ratio failures divided by total requests, and duration as p50, p95, and p99 estimated from histogram buckets. Derivation: averages conceal the tail because a median request can stay fast while the slowest five percent, often the users executing the largest checkouts, become unusable; percentiles expose that tail, and the error ratio separates a busy-but-healthy service from a smaller service failing on most requests.

Inspect these panels by operation and route, not only as one service total, because one failing endpoint can hide inside a healthy aggregate. Trap: alerting on request count alone pages during a successful launch and stays silent during a low-traffic failure, while alerting on mean duration can remain green through an incident affecting exactly the expensive requests that matter most.

\`\`\`widget
{"kind":"observability","preset":"trace"}
\`\`\`

**Try it.** Click each span in the \`GET /orders\` trace waterfall to pinpoint that 89% of the 420 ms latency is inside \`orders.list (Postgres)\` — not Auth or serialization.`,
      },
      {
        title: "Span self time assigns blame inside a request instead of blaming the whole request",
        body: `Mental model: a relay race split into legs shows where the baton actually slowed, instead of reporting only that the team finished slowly. Formal rule: a trace is a tree of spans, the root span covers the inbound request, child spans cover downstream calls, and self time for a span is its duration minus the summed durations of its direct children when children run sequentially inside it. Derivation: subtracting child spans prevents double counting, so if an API span lasts 900 milliseconds and its database child lasts 700 milliseconds, the database operation becomes the first place to investigate, while the remaining time belongs to the API span itself, queue waiting, or uninstrumented work.

Parallel children complicate the subtraction because their intervals overlap, so compare interval nesting visually before assigning blame. Async work needs explicit context propagation through queue message attributes or the worker trace becomes an orphan with a new root. Trap: reading the longest span duration as the culprit without subtracting children blames the parent that merely waiting for a slow dependency, sending the team to optimise the wrong layer.`,
      },
      {
        title: "Sampling decides which requests keep full stories and which keep only aggregates",
        body: `Mental model: a traffic investigation cannot store video of every journey, so it keeps every crash recording, samples ordinary journeys, and always counts all vehicles. Formal rule: head sampling makes the keep-or-drop decision when a trace starts, commonly retaining a fixed fraction such as one in one hundred traces for routine inspection; tail sampling decides after the outcome is known, retaining traces with errors or unusually long duration even when routine traces were dropped by the head rule. Derivation: cumulative counts from metrics remain complete because every request increments counters whether or not its trace is retained, while retained traces provide depth where depth is affordable.

A one percent sample of a scenario with 100000 requests retains about 1000 traces, enough to inspect patterns while controlling storage and ingestion cost in that scenario. Trap: retaining only successful traces makes failures invisible, retaining everything in a high-volume service converts observability into a cost incident, and adding labels such as user identifier to metrics multiplies time series until the monitoring system itself struggles under the cardinality load.`,
      },
      {
        title: "An alert earns its noise by leading to a dashboard, a runbook, and a verified recovery",
        body: `Mental model: a fire alarm that only says smoke exists somewhere sends people wandering; a labelled alarm panel naming the floor, the exit route, and the extinguisher location produces action. Formal rule: page on user-visible symptoms, such as error ratio or p95 duration breaching the objective for an operation, link the alert to a dashboard filtered to that operation and window, and attach a runbook naming the first three checks and the rollback or mitigation decision. Derivation: symptom alerts answer whether users are hurting now, while cause alerts such as CPU saturation belong on dashboards for diagnosis; separating the two keeps pages rare and meaningful.

After mitigation, confirm recovery on the same chart and window that fired, then keep the dashboard link in the incident record so the next responder starts from evidence rather than memory. Trap: a dashboard organised by team or server instead of by user journey forces the responder to reconstruct the request path during the outage, and an alert with no owner or runbook trains responders to acknowledge first and investigate later.

> **Common traps.** Tracking only *average* latency (\`mean = 45 ms\`) while 5% of users wait 6 seconds (\`p99 = 6,100 ms\`). Always alert and graph p95 and p99 percentiles.

**Quick self-check.** Why do structured JSON logs with a \`trace_id\` beat \`console.log("error in orders")\` during a high-traffic outage?`,
      },
    ],
    worked: [
      {
        title: "Instrument one checkout request across API, payment call, and worker log",
        body: `Goal: when a shopper reports a failed checkout, one identifier should retrieve the API events, the payment span, and the worker event. Step 1: at the HTTP boundary, read incoming trace context if present, otherwise start a root span named checkout.create; store trace_id and span_id in request-scoped context. Step 2: emit the order-received log event as structured fields: timestamp, level info, message order received, trace_id, span_id, order_id as an opaque operational identifier, route POST /checkout, and duration_ms filled when the response completes rather than guessed at the start.

Step 3: propagate the context header on the payment client call and in the queue message attributes for the confirmation worker; the worker extracts the same trace_id and makes its job event a child span rather than a new root. Step 4: on completion, increment the request counter with route and status-code labels, observe duration in the histogram, and increment the error counter only for failed outcomes. Verification: submit one test checkout, filter logs by the returned trace_id, open the trace, and confirm three spans nest correctly with no orphan worker span.

Runnable miniature: const ctx = { traceId: "trace-example-001", spanId: "span-checkout-01" }; const event = { level: "info", message: "order received", trace_id: ctx.traceId, span_id: ctx.spanId, route: "POST /checkout" }; console.log(JSON.stringify(event));`,
      },
      {
        title: "Find a slow checkout by moving from RED panels to a span waterfall",
        body: `Scenario measurements for one operation during a fifteen-minute window: rate holds near 40 requests per second, error ratio stays at 0.2 percent by scenario definition, p50 duration remains 180 milliseconds, but p95 rises from 320 milliseconds to 1450 milliseconds. Step 1: the RED reading frames the problem as tail latency, not failure or traffic growth, so the team avoids restarting healthy instances. Step 2: open retained traces with duration near the p95 value and inspect the waterfall: root span 1450 milliseconds, of which the database span occupies 1120 milliseconds, the payment span 210 milliseconds, and serialised remaining work about 120 milliseconds by subtraction for this scenario trace.

Step 3: filter log events carrying that trace_id and find repeated order-item queries inside one request, each individually modest and collectively dominant. Step 4: fix the query pattern, then re-read the same p95 panel for the same route over a comparable window and confirm the tail falls while error ratio and rate remain stable. Why the wrong shortcut fails: restarting every API instance treats a deterministic query cost as if it were accumulated runtime state, so the slow tail returns as soon as the same carts are processed.`,
      },
      {
        title: "Build an error-ratio alert that survives quiet nights and busy launches",
        body: `Define the alert for checkout creation over a five-minute window. Step 1: count total requests and failed requests for the operation; the ratio is failures divided by total, evaluated only when total reaches a written minimum volume for that window, because a ratio computed from two requests can swing from zero to one half on a single failure. Step 2: choose illustrative thresholds for this scenario, page when the ratio stays at or above 5 percent for the full window with minimum volume met, and open a lower-severity ticket condition when it stays at or above 1 percent for thirty minutes.

Step 3: attach a dashboard already filtered to route, status class, p95 duration, and recent deploys, plus a runbook whose first check is whether the payment dependency error budget or a database span explains the failures. Step 4: test the rule by replaying scenario counts: 3 failures among 10 requests fails the volume guard, so it records without paging; 60 failures among 1000 requests gives a ratio of 0.06 and pages when sustained. Runnable miniature: const ratio = (failures, total) => total === 0 ? null : failures / total; console.log(ratio(3, 10)); console.log(ratio(60, 1000));`,
      },
    ],
    exam: [
      {
        question: "Practice: p95 latency doubled, error ratio is unchanged, and CPU looks normal. Where do you look first and why do the obvious moves fail?",
        answer: `Practice solution: read the operation-level RED panels, then open slow retained traces and rank spans by self time, meaning span duration minus direct child durations. A dominant database or dependency span identifies the layer consuming the tail. Restarting instances fails because deterministic per-request cost returns with the same traffic, raising CPU limits fails because capacity was not the measured constraint, and reading only the mean fails because the median can remain healthy while the slowest requests deteriorate. Confirm the fix on the same p95 panel and route.`,
      },
      {
        question: "Practice: API logs for a failed job carry a trace_id, but worker logs from the queue consumer cannot be joined to it. What broke?",
        answer: `Practice solution: context propagation broke at the asynchronous boundary. The producer created or received a request context but did not write trace_id and parent span_id into the queue message attributes, so the consumer started a new root trace. Search by timestamp or customer value is unreliable because unrelated jobs collide in the same window.

Fix propagation through the message envelope, make the consumer span a child of the producer span, and add one join test with a known job identifier. Logging more fields without the shared identifier does not restore the join.`,
      },
      {
        question: "Practice: a team adds user_id as a label to every request metric and the monitoring bill and query latency explode. What is the correction?",
        answer: `Practice solution: remove user_id from metric labels because metrics aggregate over combinations, and user variety multiplies stored series, which is cardinality. Keep per-user investigation in sampled logs and traces where an individual trace_id or an authorised, redacted operational identifier can be searched on demand. Splitting metrics by endpoint, status class, and dependency keeps label combinations bounded and queries fast. Buying larger storage only pays to retain a design that queries badly; the label itself is the defect.`,
      },
    ],
    cheat: [
      "Logs record events, metrics aggregate over windows, traces sequence one request.",
      "trace_id joins stores; span_id names the current operation inside the trace.",
      "Propagate context over HTTP headers and through queue message attributes.",
      "RED per operation: rate, errors with ratio, duration as p50 p95 p99.",
      "Error ratio needs a denominator and a minimum-volume guard before paging.",
      "Span self time equals duration minus direct children; subtraction prevents double counting.",
      "Head sampling drops early by fraction; tail sampling keeps errors and slow traces.",
      "Counters stay complete even when traces are sampled; depth and counts differ.",
      "High-cardinality labels such as user_id belong in logs, never metric labels.",
      "Page on symptoms, attach runbook and filtered dashboard, verify on same panel.",
    ],
    recap: `Observability hands-on is the join of three instruments around one request: structured logs preserve searchable events, RED metrics show rate, error ratio, and duration percentiles at aggregate scale, and traces decompose a single request into nested spans whose self time localises cost. Shared trace context across HTTP and queue boundaries makes the join possible, sampling controls retention without discarding failures, and bounded metric labels keep aggregation affordable. The mechanic analogy holds end to end: the warning light proves trouble, the journey summary proves scope, and the recorder and route map prove where seconds and failures occurred.`,
    code: {
      title: "Emit a structured event carrying trace context",
      language: "javascript",
      code: `function logEvent(level, message, context, fields) {
  const event = {
    timestamp: new Date().toISOString(),
    level: level,
    message: message,
    trace_id: context.traceId,
    span_id: context.spanId,
    route: fields.route,
    order_id: fields.orderId,
    duration_ms: fields.durationMs
  };
  console.log(JSON.stringify(event));
}

const requestContext = { traceId: "trace-example-001", spanId: "span-checkout-01" };
logEvent("info", "order received", requestContext, {
  route: "POST /checkout",
  orderId: "order-123",
  durationMs: 240
});`,
      explanation: `The event is one JSON object with named fields, so a log store can filter by trace_id, route, or order_id without parsing prose. Duration is supplied by the caller when the operation completes, which keeps the field honest instead of estimated at emission time.`,
    },
    diagram: {
      title: "One identifier across three signals",
      caption: "Metrics scope the problem, logs and traces explain one request.",
      mermaid: `flowchart LR
    subgraph signals [Signals]
      M[RED metrics by operation]
      L[Structured logs with trace_id]
      T[Trace spans with parent links]
    end
    R[Inbound request] --> T
    T --> L
    T --> M
    T --> W[Worker span via queue attributes]`,
    },
  },
  "web-dev-production-engineering-deploy-strategies-blue-green-canary-and-rollback-drills": {
    intro: `Imagine changing costumes backstage while a theatre performance continues: the actors already on stage finish the scene, the next costume is fully prepared in the wings, and the director switches entrances at a planned cue. A failed costume can be abandoned before it appears, and the previous entrance remains available if the cue goes wrong. Software releases face the same constraint whenever users depend on a service that cannot pause for a wardrobe change.

One deploy strategy replaces instances gradually, another prepares a complete second environment and switches traffic at a cue, and a third exposes the new version to a small measured slice before widening exposure. These are blue-green, canary, and rolling deployment. This lesson teaches how to choose among them, how health gates and guardrail metrics decide promotion, how database changes must remain compatible while versions coexist, and how to rehearse rollback as a timed activity with an owner.

By the end you will be able to run a blue-green switch, ramp a canary from evidence, and prove the way back works.`,
    prereq: `Recall CI CD and Release Engineering, especially build-once promotion, health-gated rollout, expand-and-contract migrations, and rollback by redeploying the previous artifact. Also recall Cloud Deployment for environments, load balancing, and configuration parity. The single idea to carry forward is that old and new code run together during almost every real rollout, so schemas, payloads, and flags must tolerate both versions. If artifact digests, readiness checks, or migration ordering are unfamiliar, return to CI CD and Release Engineering first, then work through the traffic-switching mechanics here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Rolling | Replaces pods gradually; cheapest, slower rollback | Needs backward-compatible APIs |
| Blue-Green | Two full environments; instant DNS/LB switch & rollback | Costs 2× compute briefly |
| Canary | Shift 1% → 10% → 50% → 100% gated by error/latency SLOs | Smallest blast radius |`,
    foundations: `Define a release as a candidate version identified by an artifact digest or build identifier, deployed beside or instead of the currently serving version. Traffic fraction f is the share of requests routed to the candidate, where 0 means no exposure and 1 means full exposure; expected candidate requests equal f multiplied by total requests. In blue-green deployment, blue is the serving environment and green is a complete idle environment running the candidate; a router or load balancer pointer switches all traffic from blue to green at one moment after green passes verification.

In a canary deployment, f starts at a small value such as 0.05 for five percent, then advances through written stages after each stage survives an observation window. Rolling deployment replaces instances in batches while traffic continues, so versions coexist without a second environment. A health gate is a predicate that must return true before promotion: process liveness, readiness to accept work, a version endpoint reporting the expected artifact, and a smoke request exercising a real dependency path.

Guardrail metrics compare candidate and control cohorts over the same window; delta error ratio is candidate error ratio minus control error ratio, and a positive delta beyond the written threshold halts promotion. Rollback time sums detection, decision, switch, and verification times. Assumptions: routing can split and reverse traffic, previous artifacts remain deployable, and database changes used during the rollout are forward and backward compatible.

Edge cases: pinned connections, sticky sessions, cross-version worker payloads, cached DNS, and traffic too low for canary evidence.`,
    concepts: [
      {
        title: "Blue-green buys an instant reversal by paying for a second complete environment",
        body: `Mental model: two theatre entrances serve one stage, so the director can cue the prepared performer or keep the current one without rebuilding the set in view of the audience. Formal rule: provision green at full production scale, apply compatible migrations, run smoke and readiness checks against green directly, then move the routing pointer so f changes from 0 to 1 in one controlled switch, keeping blue intact until the observation window passes. Derivation: reversal after the switch is another pointer move rather than a build or a partial instance replacement, which is why rollback can be measured in routing time once detection and decision are complete.

The cost is real infrastructure, duplicated capacity during verification, and discipline about shared dependencies. Trap: calling two deployments blue-green while both versions share one database whose migration was contracted in the same release destroys independence, because switching traffic back to old code against a new schema can fail exactly when reversal is needed.`,
      },
      {
        title: "Canary exposure buys evidence in proportion to traffic, victims, and time",
        body: `Mental model: releasing water through one small gate and watching downstream gauges reveals pressure problems while most of the reservoir remains contained. Formal rule: set f by stage, hold each stage for a window long enough to collect a written minimum number of candidate requests, and compare candidate error ratio, latency percentile, and business conversion against the control cohort in the same window before advancing. Derivation: expected candidate requests equal f multiplied by total volume, so five percent of a quiet-night window may contain too few requests to distinguish a defect from noise, whereas the same fraction at peak traffic produces evidence quickly with a larger affected population.

Promotion criteria must therefore name both a maximum stage duration and a minimum evidence volume. Trap: advancing every controller stage by elapsed minutes alone promotes an untested candidate at low traffic and exposes too many users too fast at peak traffic; the percentage is a dosing control, not a timer.

\`\`\`widget
{"kind":"deploypipeline","preset":"rollout"}
\`\`\`

**Try it.** Adjust Canary traffic percentage and inject a 5xx error spike to watch automated traffic draining protect 90%+ of users.`,
      },
      {
        title: "A gate that reports process survival proves almost nothing about readiness to serve",
        body: `Mental model: a shop sign turned to open proves the lights work, not that shelves are stocked, staff can take payment, or the card reader connects to the bank. Formal rule: separate liveness, meaning the process should not be restarted because it is still running its event loop, from readiness, meaning the instance should receive traffic because configuration loaded, migrations it requires are present, and critical dependencies answer within budget. Derivation: a load balancer using only a static liveness response will route users to a process whose database pool is exhausted or whose version endpoint reports the wrong artifact, converting a deploy fault into a user-visible outage during the gate itself.

Readiness checks therefore include the expected version, required configuration presence by key name without secret values, and a bounded smoke operation against a representative dependency where the platform permits it. Trap: making liveness depend on a downstream database causes healthy processes to be restarted repeatedly during a database outage, while making readiness static hides the very failures the gate exists to catch.`,
      },
      {
        title: "The database contract decides whether rollback is a real exit or a painted door",
        body: `Mental model: two generations of workers share one workshop bench, so tools added for the new generation must not remove handles the old generation still grips. Formal rule: expand first by adding new tables, columns, or payload fields compatibly; deploy code that writes and reads tolerantly across old and new shapes; backfill data at a measured pace; contract only in a later release after the previous version is retired and no reader remains. Derivation: during blue-green switching, rolling replacement, and canary analysis, both versions can serve the same request population, so a schema that only the candidate understands breaks the control cohort immediately and makes traffic reversal unsafe.

Payload versioning follows the same rule for queues and workers. Trap: dropping a column, renaming a field, or tightening a constraint in the same release as application code because the migration passed its own test mistakes schema compatibility for the test environment; the production requirement is coexistence with the rollback target.`,
      },
      {
        title: "Rollback speed is a rehearsed chain of detection, decision, switch, and verification",
        body: `Mental model: an evacuation route timed during a drill produces a real time, while an untested exit sign produces only confidence. Formal rule: name the rollback trigger before promotion, such as guardrail breach or failed smoke after switch; name the decision owner; keep the previous artifact and environment deployable; execute the traffic reversal; verify error ratio, latency, and a smoke transaction on the restored version; communicate the action on the incident cadence. Derivation: switch time is often the most automatable segment and frequently the smallest, while detection and decision dominate real recovery when dashboards lack a baseline comparison or nobody knows who may call the reversal.

Rehearsals therefore time each segment separately and record the total against a written objective. Trap: defining rollback as rebuilding and redeploying the previous commit reintroduces build duration, dependency drift, and new failure modes into the recovery path; the rehearsed route redeploys or repoints to the retained known-good artifact.

> **Common traps.** Treating rollback as a theoretical plan you have never practiced — until a real outage reveals that an irreversible database migration blocked rolling back the app.

**Quick self-check.** When is Blue-Green preferred over a basic Rolling deploy, and what makes a Canary deploy even safer?`,
      },
    ],
    worked: [
      {
        title: "Run a blue-green release for a payment API without breaking the way back",
        body: `Goal: release a payment API change whose database work adds a provider reference column. Step 1: build one artifact, record its digest, and deploy it to green at production scale with staging-equivalent configuration keys and production values injected by the platform. Step 2: apply the expand migration that adds the nullable provider reference column; old blue code ignores the unknown column and green code tolerates absent values during backfill.

Step 3: run gates against green through its direct address: version endpoint reports the new digest, readiness confirms configuration keys and database reachability, and a smoke payment in the provider sandbox completes with the expected state. Step 4: switch the routing pointer from blue to green, watch error ratio and p95 duration against the pre-switch baseline for the written observation window, and keep blue undeployed and unmodified. Step 5: only after the new version is accepted as the rollback baseline for a later release, retire blue and schedule the contract migration that makes the column required.

Reversal before step 5 is a pointer move to blue, whose code still tolerates the expanded schema.`,
      },
      {
        title: "Size a canary stage from request volume instead of a hopeful percentage",
        body: `Scenario: a service receives 40000 requests during a thirty-minute analysis window at normal traffic. At f equals 0.05, expected candidate requests equal 0.05 multiplied by 40000, which is 2000 requests. Suppose 18 candidate requests fail and 900 of 20000 control requests fail in the same window for this scenario; candidate error ratio is 18 divided by 2000, or 0.009, and control error ratio is 900 divided by 20000, or 0.045.

Delta error ratio equals 0.009 minus 0.045, which is negative, so the scenario evidence does not show the candidate harming users relative to control. Step 2 repeats the guardrail check at the next written stage only after the minimum candidate volume is met. Contrast with a quiet window of 1000 total requests: five percent yields only 50 candidate requests, so one failure swings the candidate ratio by two percentage points and the stage must wait for volume or use an explicitly weaker decision rule owned by the team.

Runnable miniature: const total = 40000; const fraction = 0.05; console.log(total * fraction); console.log(18 / 2000 - 900 / 20000);`,
      },
      {
        title: "Rehearse rollback in staging and time every segment",
        body: `Setup: staging mirrors the production topology with blue serving and a candidate green whose smoke suite is deliberately made to fail on canary routing. Drill steps: introduce the fault, start the timer when the guardrail alert fires rather than when the fault was injected, and record detection time from the dashboard timestamp. The decision owner calls rollback from the written trigger without waiting for a root-cause theory.

The operator flips the staging routing pointer back to blue, then verifies the version endpoint, one smoke transaction, and error ratio returning to the control baseline. Each segment receives a measured duration in the drill record: detection, decision, switch, verification, and total. Findings commonly expose a missing permission on the routing change, a dashboard still filtered to the candidate, or a runbook link that opens production instead of the drill environment; each finding becomes a fix and the drill repeats.

The lesson is complete only when a second run meets the written total with no improvisation.`,
      },
    ],
    exam: [
      {
        question: "Practice: a blue-green team flips traffic back after a failure, yet old code crashes against the database. Which deploy rule was violated?",
        answer: `Practice solution: expand-and-contract was violated, most likely because the release contracted the schema or changed a payload shape before the rollback target was retired. Blue-green independence failed at the shared database even if routing reversed correctly. Restore service by forward-fixing with compatible code or restoring the contracted shape under incident control, then separate future releases so expansion, tolerant code, backfill, and contraction occur in different stages. Migrating the database backward during the incident without a tested reverse path compounds the failure.`,
      },
      {
        question: "Practice: a canary passed a short night-time analysis, then failed at morning peak. Why was the evidence misleading?",
        answer: `Practice solution: the stage advanced on elapsed time while candidate volume was too low to detect the defect, and peak traffic also changed load, cache behaviour, and dependency pressure. The correction is to require minimum candidate requests and comparable control traffic per stage, hold stages until volume is reached, and halt on guardrail delta rather than celebrate a quiet window. Promoting faster after adding instances does not repair an underpowered comparison; traffic shape is part of the experiment.`,
      },
      {
        question: "Practice: every new instance passes health checks, yet users receive errors from the moment traffic shifts. What gate defect explains the pattern?",
        answer: `Practice solution: the gate checks liveness or a static success response instead of readiness, so instances with missing configuration, exhausted pools, or unreachable dependencies receive traffic. Separate liveness for restart decisions from readiness for routing, include expected version and required configuration keys, and exercise a bounded representative smoke path where safe. Deleting the health endpoint or raising timeouts hides the defect; the gate must prove ability to serve, not only process survival.`,
      },
    ],
    cheat: [
      "Rolling replaces batches, blue-green switches whole environments, canary doses traffic.",
      "Blue means serving now; green means candidate proven beside it, pointer unmoved.",
      "Candidate expected requests equal traffic fraction multiplied by total requests.",
      "Canary stages need minimum candidate volume plus control comparison, not timers.",
      "Delta error ratio is candidate ratio minus control ratio over same window.",
      "Liveness decides restart; readiness decides routing; never confuse the two.",
      "Expand, tolerate, backfill, contract later; rollback target must survive schema.",
      "Retain previous artifact and environment until superseded by a later baseline.",
      "Rollback time is detection plus decision plus switch plus verification.",
      "Rehearse rollback in staging, time segments, fix permissions and dashboards.",
    ],
    recap: `Deploy strategies are controls over exposure and reversal: rolling replacement exchanges instances gradually, blue-green prepares a complete candidate environment for a single routing switch and instant pointer reversal, and canary releases a measured traffic fraction against a control cohort. Health gates must prove readiness and expected version rather than process survival, guardrails compare error and latency under comparable volume, and expand-and-contract database change keeps old code runnable while both versions coexist. Rollback is credible as a rehearsed chain from detection through decision, switch, and verification, with the previous artifact retained and every segment timed in advance.`,
    diagram: {
      title: "From candidate environment to controlled exposure",
      caption: "Gate first, expose gradually or by switch, keep reversal available.",
      mermaid: `flowchart TD
    A[Candidate artifact] --> B[Provision green or canary slice]
    B --> C{Readiness and smoke gates}
    C -->|fail| D[Hold traffic, fix candidate]
    C -->|pass| E[Blue-green switch or canary f rises]
    E --> F{Guardrails versus control}
    F -->|breach| G[Reverse pointer or set f to 0]
    F -->|pass| H[Promote, observe, retire old baseline]`,
    },
  },
};
