import type { TopicLesson } from "../topicLessons.js";

/**
 * Testing and Delivery — 8 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const testingAndDelivery: Record<string, TopicLesson> = {
  "web-dev-testing-and-delivery-e2e-testing-with-playwright": {
    intro: `Imagine hiring a very literal new tester on the first day. You hand them a checklist that says open the shop, put two items in the basket, pay, and tell me whether the confirmation screen appears. They follow the checklist exactly, in a real browser, and they write down exactly what they saw.

That is an end-to-end test with Playwright: an automated new tester driving a real browser the way a visitor does, and reporting pass or fail from what the page actually shows. End-to-end, shortened to E2E, means the test crosses every layer a user crosses, from the page on screen down through scripts, network calls, and whatever backend the test chooses to use. Playwright is a test runner and browser automation library from Microsoft that controls Chromium, Firefox, and WebKit browsers, waits intelligently instead of guessing, and records enough evidence that a failure can be replayed step by step.

The engineering skill in this topic is not clicking buttons with code. It is choosing a few journeys that matter, writing them so they cannot pass by accident, keeping them independent of each other, and making sure a red result in continuous integration always means something a human would care about.`,
    prereq: `Recall Testing JavaScript Applications for arrange, act, and assert, and Forms Validation and UX States for labels, errors, and visible outcomes a browser test can assert. The single idea is agreement between the test and the user: roles and labels are selectors because they are also accessibility contracts. If async waiting, page objects, or isolated browser contexts are unfamiliar, return to Testing JavaScript Applications first, because Playwright mechanics here assume deterministic arrangement before action.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| User locators | Prefer \`getByRole\`, \`getByLabel\`, \`getByText\` | Never select \`.btn-primary > div:nth-child(2)\` |
| Auto-wait | Use web-first \`await expect(loc).toBeVisible()\` | Never hardcode \`waitForTimeout(3000)\` |
| Isolation | Each test gets a fresh BrowserContext & seeded data | Safe for parallel CI shards |`,
    foundations: `Start from zero. A browser test needs a running web application, usually served at a base URL configured once in a file named playwright.config, so tests can write page.goto with a path such as /cart instead of repeating a full origin. Playwright launches a browser, creates a fresh browser context for each test (a context is an isolated profile with its own cookies and storage, like a clean browser window that forgets everything when it closes), and gives the test a page object that can navigate, click, type, and ask what is visible.

Isolation by default is the foundation of determinism: one test cannot leave a logged-in session or a half-filled form behind for the next test, because the next test starts in a new context. Projects in the config are named run targets, commonly one per browser engine or device profile, and the same test file can run under several projects. Workers are parallel processes that run tests at the same time; fullyParallel lets tests inside one file run in parallel too, which is only safe when data does not collide.

Retries rerun a failed test a set number of times, conventionally only on continuous integration, and artifacts such as traces, screenshots, and video are captured on failure so a developer can replay what the browser saw. Actionability is Playwright's name for its built-in readiness checks before an action: the element must be attached, visible, stable (not animating), enabled, and able to receive the event. Because of that machinery, well-written Playwright tests rarely need manual sleeps.

What they still need from the author is good selectors, seeded independent data, and assertions that describe user-visible truth rather than implementation detail.`,
    concepts: [
      {
        title: "Ask what the test proves before you write it.",
        body: `Every test is an experiment with an arrange step, an act step, and an assert step. Arrange means putting the world into a known state, for example a cart that already contains two items. Act means doing the one user action under examination, such as clicking the checkout button.

Assert means observing the result that matters, such as a confirmation heading naming the order. This structure, often shortened to AAA, forces a question that saves whole suites: at which boundary must this behaviour be observed? A unit test for a price function cannot prove the checkout button is clickable, and a browser test that rechecks every arithmetic rule is an expensive way to learn what a function test would say in milliseconds.

The familiar test pyramid is a cost model, wider at the base and narrower at the top: many fast unit tests at the bottom, fewer integration tests through real boundaries in the middle, and a small number of end-to-end journeys at the top, because a browser run is the slowest and least precise way to localize a fault. The pyramid is not a law that every project must copy exactly, but the cost gradient is real in every project. Place each assertion at the cheapest boundary that can actually prove it, and reserve E2E for behaviour that only a whole assembled system can prove: routing, rendering, forms, network calls, and the visible result together.

A suite designed this way fails loudly and points near the cause; a suite designed by folder structure mirrors the code and proves little.`,
      },
      {
        title: "Choose selectors a user would recognize.",
        body: `A selector is the instruction that finds an element on the page. Playwright's preferred locators mirror how people and assistive technology perceive the page. getByRole finds an element by its accessibility role and, when needed, its accessible name, for example getByRole with the role button and the name Add to cart. getByLabel finds a form control by the text of its label, which is exactly how a person scanning the form understands it, and it doubles as an accessibility requirement because a control without a label is hard for everyone. getByPlaceholder and getByText cover cases where those are the honest identifiers, while getByTestId reads a data-testid attribute that the team deliberately places for tests. Prefer role, label, and text first; use test identifiers for elements with no accessible name, such as a canvas chart wrapper or an icon-only control whose accessible name lives elsewhere; reach for CSS selectors last, because class names are styling decisions that change during redesigns that have nothing to do with behavior.

Scoping is the second half of selector discipline: a locator().filter or a chained getByRole inside a row narrows the search to one table row for a named customer, so the test says which row it means instead of hoping the first match is the right one. Playwright is strict by default: an action or assertion on a locator that matches several elements fails, and that strictness is a gift, because ambiguous selectors are usually ambiguous tests. The temptation is to silence strict mode with a first-match shortcut.

Resist it. Disambiguate by role, label, row, or test identifier until exactly one element matches, and the test will then break only when the user-facing meaning breaks, which is precisely the signal you want.

\`\`\`widget
{"kind":"testinglab","preset":"doubles"}
\`\`\`

**Try it.** Pair behavioral test design with Playwright's user-facing locators (\`getByRole\`, \`getByLabel\`) and auto-waiting assertions instead of brittle CSS selectors and \`waitForTimeout\`.`,
      },
      {
        title: "Let the runner wait, and assert with retries.",
        body: `Flakiness, meaning a test that passes and fails on the same code for timing reasons rather than real defects, usually comes from the author guessing how long the page needs. Playwright removes most guessing with two mechanisms. First, actions such as click and fill automatically wait for actionability, polling until the element is visible, stable, enabled, and receiving events, or until the action timeout expires and the error tells you which condition never became true.

Second, web-first assertions returned by expect on a locator retry until their condition holds or the expect timeout expires. So expect(locator).toBeVisible() and expect(locator).toHaveText(...) following a click do not sample the page once; they keep checking while the application settles, which is exactly the semantics of a user waiting for the screen to update. The anti-patterns are a fixed sleep, which is either too short on a loaded continuous integration machine or wastes seconds on a fast laptop, and a one-shot read such as asking for textContent immediately and comparing it, which samples a moment that may precede the update.

There are legitimate waiting tools for boundaries the locator assertions cannot see: expect.poll repeats a callback that returns a value until it matches, useful for a badge count fed by a stream; waitForURL waits for navigation; waitForResponse waits for a named network response you genuinely need to observe. Use them sparingly and name the condition they wait for. If a test needs a sleep, that is diagnostic information: some state is not exposed through the interface, and the fix is usually a better assertion or a seeded deterministic backend, not a longer nap.`,
      },
      {
        title: "Isolate every test with its own data.",
        body: `Parallel tests and shared data are the most reliable way to manufacture interference. Two tests adding items to the same shared cart, deleting the same shared product, or logging in as the same shared user will eventually collide, and the failure will look random because it depends on scheduling. The cure is a discipline with three parts.

Seed per test: create the exact tenant, user, product, or order the test needs shortly before the test uses it, ideally through an API helper or a test-only seed endpoint that returns fresh identifiers, and derive uniqueness from a random or run-scoped suffix so parallel workers never generate the same name. Clean up per test: delete or cascade-delete what was created in a teardown step, because continuous integration environments accumulate zombie rows until queries slow down and unrelated tests start behaving strangely on data nobody remembers creating. Never depend on order: a test must pass whether it runs first or last, alone or in a shard, because sharding and parallel workers reorder execution by design.

Playwright fixtures support this lifecycle directly. A fixture is a named resource with guaranteed setup and teardown, and test.extend lets a suite define fixtures such as a seeded order or an authenticated page that compose with the built-in ones. When a fixture sets up data, it also owns destroying it, which makes cleanup a property of the abstraction rather than a hope that every test author remembers.

Think of each test as renting a clean room and returning it clean; the suite then scales by adding rooms, not by cramming more guests into one.`,
      },
      {
        title: "Log in once, then reuse the session honestly.",
        body: `Real login through the interface is slow, and doing it in every test multiplies that cost across the whole suite while also coupling every test to the login page. Playwright solves this with storage state: the serialized cookies and web storage of a browser context, saved to a file after one real login and injected into later tests so they start authenticated immediately. The modern, well-established pattern is a setup project.

The config declares a project whose only job is an authentication test file; that test opens the login page, signs in as a fixture user, and saves the context state with context.storageState to a path such as auth/user.json. Other projects depend on the setup project and declare that storage state file, so Playwright runs setup first and then gives every test the saved session. Three honest caveats keep this pattern safe.

First, keep exactly one test that walks the real sign-in interface, because the saved session proves nothing about whether a new user can still log in. Second, treat the state file as a secret: it contains live session material, so it belongs in a local or continuous integration secret location and in version control ignore rules, never committed. Third, expect expiry: sessions end, passwords rotate, and the symptom is tests suddenly landing on a login page, at which point the setup reruns and refreshes the state rather than every test learning to re-login.

Done this way, fifty tests stop paying an eighteen-second login tax each, and the suite gets faster without getting less truthful, because the one genuine login test still guards the real flow.`,
      },
      {
        title: "Control the network at the route boundary.",
        body: `A hermetic test is one whose outcome does not depend on outside systems it does not control. page.route lets a test intercept network requests matching a URL pattern and decide their fate: fulfill the request with a chosen status and JSON body, abort it as if the network failed, or let it continue to the real server. Fulfilling cart and product requests with fixture JSON makes the journey test independent of a backend deployment, fast enough to run on every pull request, and able to run offline. Aborting or fulfilling with an error status tests the failure screens that production users see during outages, which happy-path tests never reach.

Capturing the outgoing request body lets the test assert what the application sent, for example that checkout posted exactly the two seeded item identifiers, which turns a vague screen check into a contract check at the boundary the user cares about. The cost is divergence risk: a mock that drifts from the real API teaches the suite to pass against a fiction. Manage that cost deliberately rather than discovering it in production.

Keep the mocked surface small and shaped by the same contract the backend is held to, keep a separate small set of integration runs against a real staging backend on a schedule, and let contract testing, covered later in this module, keep the mock honest. Mock at the network boundary, which is the interface the browser actually uses, and never by monkey-patching application internals from the test, because then the test proves the patch works rather than the product.`,
      },
      {
        title: "Parallelize with workers and shards, safely.",
        body: `Speed is a design constraint, not a luxury, because a suite that takes forty minutes stops being run and therefore stops protecting anything. Playwright parallelizes at three levels. Within one machine, workers are separate processes running tests concurrently; the worker count defaults sensibly, and fullyParallel extends parallelism to tests inside a single file.

Across projects, each browser engine and device profile is its own target, useful for confirming a journey in Chromium during development and across engines on a schedule rather than everywhere on every change. Across machines in continuous integration, sharding splits the test list into numbered slices such as shard one of four, with each runner executing one slice and a merged report combining the results; suite wall-clock time falls roughly by the shard count until overhead and the slowest single test dominate. None of this is safe by default: parallelism multiplies collisions unless every test owns unique data, unique accounts, and unique files, which is why isolation is a prerequisite rather than a follow-up optimization.

Retries interact with parallelism honestly only when they are treated as evidence collection, not camouflage. A common configuration retries twice on continuous integration and never locally, captures a trace on the first retry, and reports retried passes separately so the team can see that a test is flaky even when the pipeline stays green. Balance the shard count against runner cost and feedback time; four shards that finish in six minutes serve developers better than sixteen shards that finish in four, if the extra runners cost more than the saved attention is worth.`,
      },
      {
        title: "Collect evidence, and treat flakes as bugs.",
        body: `A failing test without evidence starts an argument; a failing test with a trace ends one. Playwright's trace viewer records a timeline of the test with DOM snapshots, actions, and network activity, and opening the trace locally replays the page state at each step without rerunning the test. Screenshots on failure show the final screen, video shows the whole run when a team chooses to pay its storage cost, and the HTML reporter links artifacts from the report.

Configuration on continuous integration typically captures traces on first retry, screenshots only on failure, and uploads the test-results directory as a build artifact, turning every red run into inspectable evidence. Visual regression, comparing a screenshot against an approved baseline with expect(page).toHaveScreenshot, extends evidence to appearance: it catches a broken layout, a missing font, or a token change that no locator assertion would notice. Use it for a small number of critical screens and stable states, mask dynamic regions such as timestamps and avatars, and review baseline changes in pull requests the way a developer reviews code, because approving a new baseline is approving the new pixels.

Flaky tests need a process, not patience. Reproduce or inspect the trace, name the root cause class, which is usually shared state, a timing guess, or an external dependency, fix that class, and only then remove the quarantine. Track flake rate per test honestly; a suite with a few percent flake rate trains everyone to ignore red, and ignored red is the same as no suite at all.

> **Common traps.** Sprinkling \`await page.waitForTimeout(2000)\` to paper over flaky tests — it makes the suite slow on fast machines and STILL flakes whenever CI is slightly busy.

**Quick self-check.** Why does \`page.getByRole("button", { name: "Checkout" })\` simultaneously reduce test flakiness AND verify accessibility?`,
      },
    ],
    worked: [
      {
        title: "Worked example: hermetic checkout, end to end.",
        body: `Goal: prove a shopper with two items in the cart can check out, without depending on a deployed backend. Arrange: the test registers route handlers before navigating. A pattern matching the cart endpoint is fulfilled with fixture JSON listing two seeded products.

A pattern matching the checkout POST captures the request body into a variable, then fulfills status 200 with an order identifier. Code shape, in plain JavaScript style: await page.route('**/api/cart', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(cartFixture) })); and for checkout, read route.request().postDataJSON() into a captured variable before fulfilling. Act: page.goto('/cart'), assert both product names are visible with getByRole, click the checkout button found by role and name, fill the address fields found by getByLabel, and submit.

Assert: the confirmation heading becomes visible through a retrying assertion, contains the order identifier, the cart badge shows zero or the cart page is empty, and the captured POST body contains exactly the two seeded identifiers and the typed address. Then a second test proves the failure path: the checkout route fulfills status 500, the shopper sees an alert role element and a working retry button, and no confirmation appears. Why this works: every external dependency is either fixture data or an explicitly captured boundary, so the test is deterministic, runs offline in seconds, and its failure messages name the exact step that broke.

What it does not prove: that the real backend honors the same shapes, which is the job of the contract and nightly integration layers.`,
      },
      {
        title: "Worked example: one login, reused by the whole suite.",
        body: `Before: every test signed in through the interface, and the suite paid that cost dozens of times; a representative before-and-after is a suite wall time dropping from roughly eighteen minutes to roughly four when login is removed from each test. Arrange once: an auth setup project runs a dedicated spec that navigates to the login page, fills the email and password fields by label, submits, waits for a visible account element with a retrying assertion, and saves storage state with context.storageState to a path inside an ignored directory. Configure the main project to depend on the setup project and to use that storage state file, so Playwright guarantees ordering.

Act in each real test: navigate directly to the protected page and begin already authenticated, in well under a second of setup. Assert the one dedicated login test still exercises the genuine interface, including the wrong-password error, because the saved state would otherwise hide a broken login page completely. Handle expiry deliberately: the saved state carries cookies with lifetimes, and when the fixture session expires the symptom is a redirect to login; the remedy is rerunning setup, and projects can be configured to refresh state in setup rather than teaching fifty tests to cope.

Security note, stated plainly: the state file is a credential. Keep it out of version control, out of public artifacts, and scoped to a fixture account with no real privileges, because anyone who obtains it can act as that account until it expires.`,
      },
      {
        title: "Worked example: fixing a flaky notification badge.",
        body: `Symptom: a test asserting a notification badge reads 1 fails intermittently, mostly under continuous integration load. Diagnose before touching code: open the trace from a failed run and observe that the assertion executed at a moment when the badge still showed 0, because the comment posted successfully but the badge update arrived later over a push channel. The test sampled once at the wrong instant; the application behaved correctly throughout.

Arrange a deterministic world: seed a unique user whose badge starts at 0, so no earlier activity pollutes the count. Act: post a comment through the interface. Assert with retries instead of a sample: expect(page.getByTestId('notification-badge')).toHaveText('1', { timeout: 5000 }).

The retrying assertion polls until the text becomes 1 or the timeout expires, matching how a human would watch the badge change, and a failure after five seconds now means the update truly never arrived. Variants of the same fix: expect.poll wrapping a callback that reads the badge and returns its count, when the value comes from an API response the test polls directly. Result to demand before closing the ticket: a long run of consecutive green executions, commonly two hundred in a row across local and continuous integration, with the trace retained from the original failure as the before evidence.

The lesson generalizes: most flake tickets are assertion-timing mistakes or shared-state mistakes wearing a timing costume, and the trace converts superstition into diagnosis.`,
      },
      {
        title: "Worked example: a custom fixture that seeds and cleans up.",
        body: `Problem: several tests need an order in a known state, and hand-writing seed calls plus manual deletion in every test guarantees both drift and leftovers. Solution: define the lifecycle once with test.extend. Sketch in TypeScript style without type annotations so the shape is clear: const testWithOrder = test.extend({ seededOrder: async ({ request }, use) => { const res = await request.post('/api/test/seed-order', { data: { sku: 'T-1', tag: uniqueTag() } }); const order = await res.json(); await use(order); await request.delete('/api/test/seed-order/' + order.id); } }); The request fixture here is Playwright's API request context, so seeding uses HTTP against the test backend rather than driving the interface to create fixtures, which keeps arrangement fast and honest.

The use call hands the seeded order to the test, and code after use runs as teardown even when the test body fails, because the fixture runner guarantees it. uniqueTag derives a fresh suffix per run, for example from the worker index plus a random component, so parallel workers create distinguishable orders and assertions can find the right row by a scoped selector. Verify the fixture with a negative case: deliberately break the cleanup path in a scratch run and confirm the partner test or a data audit notices the leftover, proving teardown is really wired. Then remove the deliberate break.

A fixture like this is a small piece of production-grade infrastructure: setup, handoff, and teardown owned in one place, reused by every test that needs the same world.`,
      },
      {
        title: "Worked example: sharding a slow suite in continuous integration.",
        body: `Situation: a browser suite grows past twenty minutes on one runner, and developers stop waiting for it. Step one is not buying runners; it is checking whether tests are parallel-safe, because sharding a suite with shared accounts just distributes the collisions. Give each test its seeded data and its own fixture user, delete what it creates, and confirm the suite passes with several workers locally and in shuffled order.

Step two: choose a shard count from the target feedback time. If one runner needs twenty minutes and the team wants roughly five, four shards is the arithmetic starting point, invoked in continuous integration as separate jobs each running the suite with a shard argument selecting one of four slices, each job uploading its own report and artifacts. Step three: merge results.

Playwright's blob reporter produces per-shard report files that a single merge step combines into one HTML report, so nobody reads four partial reports and sums them in their head. Step four: capture evidence correctly per shard: traces on first retry, screenshots on failure, retries set to two only when the continuous integration environment variable is present, and forbidOnly enabled there so a stray test.only cannot silently shrink the suite. Expect diminishing returns: startup, browser launch, and the single slowest test set a floor no shard count can cross.

If one test takes four minutes alone, fix or split that test before adding runners. Report the outcome where the team will see it: wall time before and after, and the flake rate per shard, because a faster suite that flakes more often has not actually improved feedback.`,
      },
      {
        title: "Worked example: visual regression that earns its keep.",
        body: `Goal: catch unintended visual breakage on the screens users trust most, without reviewing a thousand pixel diffs per pull request. Scope: two or three critical pages in a stable state, for example the signed-out pricing page and the checkout summary with seeded items, at one desktop viewport in the pull request project. Arrange determinism first, because screenshots compare pixels: seed data so prices and quantities are fixed, disable animations through a reduced-motion setting in the project so nothing is mid-transition, and mask dynamic regions by passing a mask list of locators, such as a timestamp line, to toHaveScreenshot.

Act: navigate, wait for the key heading with a retrying assertion, then capture with await expect(page).toHaveScreenshot('pricing.png', { maxDiffPixelRatio: 0.02 }); The tolerance allows anti-aliasing and font-hinting noise while still failing on real layout shifts. When a pull request intentionally restyles the page, the test fails with a diff image; a reviewer opens the before and after, confirms the change matches the design intent, and regenerates baselines by running the suite with the update-snapshots flag, committing the new baseline images in the same pull request. Guard the process with two rules: baselines are reviewed like code, never bulk-approved unread, and the screenshot list stays small, because every baseline is a maintenance obligation.

A second, nightly project can cover more viewports and browsers at lower frequency. The payoff is concrete: a token or spacing change that no locator test would notice shows up as an unmistakable picture, at the moment the change is still cheap to revert.`,
      },
    ],
    exam: [
      {
        question: "Practice: why does Playwright wait automatically, and what must the author still do well?",
        answer: `Practice answer: actions poll for actionability, meaning attached, visible, stable, enabled, and receiving events, and web-first assertions retry until their condition holds or times out, so most timing races disappear without sleeps. The author must still write retrying assertions instead of one-shot reads, choose locators that mean one thing, and seed independent data per test. A sleep or an immediate text read reintroduces exactly the guessing the runner was built to remove.`,
      },
      {
        question: "Practice: a teammate proposes .first() wherever strict mode complains. What is wrong?",
        answer: `Practice answer: strict mode failures are information that the selector is ambiguous, and picking the first match makes the test depend on document order, which redesigns and sorting changes alter silently. The correct response is to scope the locator by its row, heading, region, or stable test identifier until exactly one element matches, so the test breaks when meaning breaks rather than when ordering shuffles. Blind first-match selection converts a precise failure into a future false pass or a baffling failure.`,
      },
      {
        question: "Practice: what does storage state contain, and how must it be handled?",
        answer: `Practice answer: storage state is the serialized cookies and web storage of an authenticated browser context, saved after one real login and injected into later tests through a setup project. Handle it as a credential: keep it out of version control and public artifacts, scope it to a low-privilege fixture account, refresh it when sessions expire, and keep one genuine interface login test because reused state proves nothing about the login page itself working.`,
      },
      {
        question: "Practice: what do route() mocks buy, and what is their main risk?",
        answer: `Practice answer: route fulfillment buys determinism, speed, offline runs, controlled error injection, and the ability to capture outgoing request bodies for assertion. The main risk is divergence from the real API, where the suite passes against a fiction. Mitigate by keeping mocked shapes contract-bound, running a small nightly project against a real staging backend, and protecting the boundary with contract tests, rather than by abandoning hermetic tests that are otherwise the fastest honest layer.`,
      },
      {
        question: "Practice: design determinism for a test that seeds an order and pays for it.",
        answer: `Practice answer: create a uniquely tagged order through an API fixture with setup and guaranteed teardown, fulfill the payment endpoints or point them at a sandbox with known outcomes, assert the confirmation through a retrying locator assertion, and assert the captured payment request body exactly. Give the test no dependence on other tests, wall-clock time, or shared accounts, and make cleanup run even on failure. Determinism is independence plus retrying observation plus a controlled network.`,
      },
      {
        question: "Practice: a suite is green only because retries pass twenty percent of tests. What do you do Monday morning?",
        answer: `Practice answer: treat the retry rate as the defect, not the inconvenience. Pull traces for the retried tests, classify each root cause as shared state, timing assertion, or external dependency, fix the cheapest class first, and keep reporting retried passes separately until the rate reaches zero. Quarantine a test only with an owner and a deadline, because retries configured as policy teach the whole team that red is normal, and a suite nobody believes protects nothing.`,
      },
    ],
    cheat: [
      "Pyramid correctly: many unit, fewer integration, few critical E2E journeys.",
      "Playwright: real browsers, fresh context per test, actionability wait built in.",
      "Selectors: getByRole and getByLabel first, testId for gaps, CSS last.",
      "Strict mode is a gift: scope by row or region, never blind first match.",
      "Retry assertions toBeVisible and toHaveText; never sleep or sample once.",
      "expect.poll and waitForURL for conditions locators cannot see; use sparingly.",
      "Seed per test with unique tags; teardown guaranteed by fixtures, always.",
      "Auth: setup project saves storageState once; keep one real login test.",
      "Storage state is a secret: ignore it in git, scope it to a fixture user.",
      "route fulfill, abort, continue: hermetic speed plus deliberate error screens.",
      "Mocks drift: contract-test the boundary and run nightly against real staging.",
      "Shard and parallelize only after isolation; traces on failure end arguments.",
      "Quarantine flakes with owner and deadline; fix causes, not retry counts.",
    ],
    recap: `Playwright end-to-end testing is the user-truth layer of the pyramid: a small number of critical journeys driven in real browsers, found by accessible role and label, awaited by the runner instead of by sleeps, isolated with seeded per-test data and guaranteed teardown, authenticated once through a setup project, made hermetic at the route boundary, parallelized by workers and shards only after isolation holds, and evidenced by traces and screenshots when something breaks. Its discipline is economic: spend browser time only where a whole assembled system must prove itself, keep every red result meaningful by hunting flake causes instead of retrying over them, and keep the mocked network honest with contract and staging checks, so that green on a pull request genuinely predicts green for the user.`,
    code: {
      title: "Hermetic checkout: capture the request, wait for the truth",
      language: "javascript",
      code: `import { test, expect } from '@playwright/test';

let capturedBody = null;

test.beforeEach(async ({ page }) => {
  await page.route('**/api/cart', async (route) => {
    const body = JSON.stringify({ items: [{ id: 'sku-1', qty: 2 }] });
    await route.fulfill({ status: 200, contentType: 'application/json', body: body });
  });
  await page.route('**/api/checkout', async (route) => {
    capturedBody = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ orderId: 'ord-123' }) });
  });
});

test('checkout posts the seeded cart and shows confirmation', async ({ page }) => {
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await page.getByLabel('Address').fill('12 Workshop Lane');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: /order confirmed/i })).toBeVisible();
  await expect(page.getByText('ord-123')).toBeVisible();
  expect(capturedBody.items.length).toBe(1);
});
`,
      explanation: `Route fulfillment makes the journey hermetic, the captured request body turns a screen check into a boundary assertion, and retrying assertions replace sleeps. Syntax checked with node --check as a .mjs file; it still needs a real browser, the Playwright runner, and an app serving /cart to execute honestly.`,
    },
    diagram: {
      title: "The test pyramid, the correct way up",
      caption: "Wide base of fast unit tests, narrow top of few E2E journeys; load tests are a separate axis.",
      mermaid: `flowchart TD
 U[Unit tests: many, fast, isolated] --> I[Integration: fewer, real boundaries]
 I --> C[Contract: boundaries between teams]
 C --> E[E2E: few critical journeys]
 E -. separate axis .-> L[Load and soak: capacity]`,
    },
  },
  "web-dev-testing-and-delivery-storybook-and-component-testing": {
    intro: `Think of a theatre company before opening night. No sane director rehearses a whole production by running all three acts from the start every time; actors repeat their own scenes, in costume, on the real stage, until each scene is right, and only then does anyone run the full play. Storybook is that rehearsal room for user interface components.

A component is a reusable piece of screen, such as a button, a form field, or a checkout summary, and a story is one named scene for that piece: this button, disabled, in the dark theme, while loading. Storybook is a development environment where each component is rendered alone with chosen props, meaning the inputs a parent would pass it, surrounded by the providers it needs, and every meaningful state is reachable by clicking its name. Component testing then proves the scene works: a play function performs real interactions inside the story, clicks and typing included, and asserts the visible result, while accessibility rules and screenshot comparisons check qualities a logic test cannot see.

The intuition to carry through this topic is that most interface quality is decided at component scale, where feedback takes seconds and the fix is a line of markup, long before a browser journey through assembled pages could even point at the broken piece.`,
    prereq: `Recall E2E Testing with Playwright for accessible selectors, retrying assertions, seeded data, and placing assertions at the cheapest provable boundary. HTML Semantics and Accessibility supplies the label and role vocabulary stories rely on. The single idea is component-scale truth: most interface states can be rehearsed alone faster than through assembled pages. If play functions, decorators, or mock service workers are unfamiliar concepts, revisit E2E Testing with Playwright first, because this lesson moves the same discipline down to isolated scenes.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Component APIs | Clean props & semantic tokens | Review Design Systems |
| State matrix | Write stories for default, loading, empty, error, long-text | Not just happy path |
| Interaction tests | Use \`play\` functions + axe-core a11y addon | Catch regressions automatically |`,
    foundations: `Storybook's configuration has three moving parts worth naming precisely. A preview file, conventionally .storybook/preview, holds global setup: decorators that wrap every story in theme providers, routers, or internationalization context, parameters that configure addons for all stories, and any browser service setup such as mocking. A stories file per component uses the Component Story Format, abbreviated CSF, where a default export describes the component with a title used for navigation grouping, the component itself, default args, and argTypes describing each prop for the controls panel and generated documentation tables, and each named export is one story with its own args, decorators, parameters, or play function.

An addon is a plugin that adds a panel or behavior: controls for tweaking args live, actions for logging emitted events, docs for generated prop tables and composed pages, viewport for resizing to device sizes, accessibility for automated axe checks per story, and interactions support for running play functions. Stories are typed in TypeScript projects with helpers from the framework package, commonly Meta for the default export and StoryObj for story objects, which keeps args checked against the component's props. Two execution paths matter.

In the browser UI a developer opens a story and watches it render. In continuous integration a static build of Storybook is produced and a test runner visits every story, executes play functions, and reports failures per story, giving component behaviour the same gate status as unit tests. Network-shaped stories commonly use Mock Service Worker, abbreviated MSW, whose service worker intercepts fetch calls in the browser so a form story can answer success, validation error, or server error on demand.`,
    concepts: [
      {
        title: "One story per meaningful state, named like states.",
        body: `A story earns its existence by naming a state a designer or user can recognize: Primary, Destructive, Loading, Disabled, WithIcon, EmptyResults, ErrorWithRetry. The set of stories for a component is effectively its public contract, the complete list of situations the component promises to handle. Building that list is design work disguised as bookkeeping.

For a button the honest matrix is variants multiplied by a few conditions: primary, secondary, and destructive appearances; small, medium, and large sizes; loading, which must also imply non-interactive; disabled; and a dark-theme rendering under its decorator. For a data table the states are populated, empty, loading skeleton, error with retry, and overflow with many rows. Resist the combinatorial explosion of generating every permutation as a separate story, because a catalog of four hundred near-identical scenes diffs noisily and reviews nothing.

Vary one dimension at a time from a sensible default, and let controls cover the remaining permutations interactively for exploration. Names are search terms: a reviewer hunting the error state should find ErrorWithRetry by scanning, not by opening Story14. Decide defaults deliberately, because the first story a new hire opens becomes their mental picture of the component, and a default that shows a spinner teaches the wrong lesson.

When a story list is complete, a useful test passes: pointing at any state in a design review, someone can click its name and see it, themed, at plausible size, without navigating the application to find it.`,
      },
      {
        title: "Preview decorators give every story its world.",
        body: `Components rarely render alone in production. They sit inside a theme provider that supplies colors and fonts, a router that answers navigation context, an internationalization provider that supplies translated strings, a data client that supplies query behavior, and sometimes an authentication context that says who is viewing. A story that omits this world renders a lie: unstyled colors, missing translations, or a crash on the first router hook.

Decorators solve this by wrapping stories in shared trees, either globally in the preview file for needs every story has, or per component and per story for needs only some stories have, such as a dark theme applied through a data attribute on a wrapper, a narrow viewport frame, or a restored session for an authenticated header. Keep the global layer minimal and universal, because a global decorator that fetches data or mounts the whole application shell slows every story and hides isolation failures. Put component-specific context at component level, where the dependency is visible next to the stories.

Parameters deserve the same discipline: they are the per-story configuration channel for addons, holding things such as mock handlers, viewport choices, or documentation layout, and they should read as data rather than hidden switches in code. A reliable smell test is portability: a story copied into a fresh checkout should render correctly from the preview plus its own file alone, with no paragraph of tribal instructions. When a component needs a provider that production always supplies, teach the preview to supply it, so the story stays about the component rather than about assembling its surroundings from memory each time.

\`\`\`widget
{"kind":"designtokens","preset":"density"}
\`\`\`

**Try it.** Test components across real edge-case states (empty, loading, error, compact, dark mode, mobile) in isolation before assembling full pages.`,
      },
      {
        title: "Play functions turn a story into a test.",
        body: `A static story proves a component can render. A play function proves it can behave. The play function runs after the story renders, receives the canvas element that contains the story output, and uses a within helper scoped to that canvas to query elements exactly as a testing library would: by role, by label, by text.

Interactions use user-event semantics, meaning realistic sequences rather than direct method calls: clicking a button dispatches the pointer and focus events a browser would, typing fills a field character by character with selection behavior, and tabbing moves focus through the page. Each meaningful step can be wrapped in a named step callback so the interactions panel narrates the scenario in plain language. Assertions then check the observable outcome: after submitting an empty form, an alert appears and focus moved to the error summary; after a successful save, a status message confirms it.

The expect used inside stories comes from the testing utilities package, exported as @storybook/test in Storybook 8 and as storybook/test in Storybook 9, and it provides the familiar matcher vocabulary including visibility and document-presence checks. The same play function executes in three places without modification: interactively in the Storybook UI while developing, headlessly through the test runner in continuous integration, and under newer portability tooling, which is why a play function is an asset rather than a demo script. Two cautions keep play functions honest.

Scope queries to the canvas, because the surrounding Storybook chrome is not part of the component. Assert user-visible outcomes and roles, not internal state or call counts on private functions, so refactoring the component internals does not rewrite its stories.`,
      },
      {
        title: "Controls and docs make the contract readable.",
        body: `A storybook that only developers can use wastes half its value. Controls let anyone, including designers and product reviewers, change arg values from a panel and watch the component react: swap the variant, type a long label, toggle loading, pick a size. argTypes is where that power is made safe and legible, because it declares each prop's control type, such as a radio list for variant, a boolean switch for disabled, a number field for a count, and a short description that becomes the documentation table entry. Well-described argTypes generate a prop table that reads like an API reference: name, type, default, description.

The docs addon composes these tables with usage guidance, do and do not examples, and accessibility notes into pages a consumer can pin alongside a release. In current Storybook versions, tagging a meta export for autodocs generates such a page from the component and stories automatically, which is a strong default for a component library and a poor fit for one-off application components whose documentation is mostly usage-in-context. Either way, the discipline is the same: descriptions are written for the engineer in another team who will misuse the prop at 2 a.m. unless the table warns them, so say what happens with an empty string, what the callback receives, and which combinations are forbidden.

Treat the public prop surface like an API: adding an optional prop is compatible, making a prop required or changing its type is a breaking change for every consumer, and the generated table makes that break visible in review. A storybook with precise argTypes is documentation that cannot quietly go stale, because it is compiled from the same types the component ships with.`,
      },
      {
        title: "Accessibility checks belong at component scale.",
        body: `Accessibility, shortened a11y, is the property that people using assistive technology or keyboard navigation can perceive and operate the interface. Automated tools such as axe, surfaced by the accessibility addon, check each rendered story against objective rules: images need alternative text, form controls need labels, interactive elements need discernible names, color contrast must meet thresholds, and ARIA roles and attributes must be used validly. Running axe per story in continuous integration converts these from advice into a gate, and the economics are compelling because a missing label on a field component is a one-line fix in the story that reveals it, whereas the same defect assembled into fourteen pages becomes archaeology.

Configure the addon so violations fail the build rather than decorating a panel nobody opens, and keep the violation output attached to the story name so the failing component is identifiable from the log line alone. Automation has honest limits that must be stated to users of the report: axe cannot judge whether alt text is meaningful, whether reading order makes sense aloud, whether focus order follows the visual logic, or whether a keyboard trap exists across a modal boundary. So pair the automated gate with a manual keyboard pass executed as a play function where possible, tabbing to the target control and asserting document.activeElement, and with variant stories for the conditions automation can check cheaply, such as the dark theme where contrast ratios change and a reduced-motion rendering where animation must be absent or vestigial.

The claim to make in review is precise: every story passes the automated rules, focus behaviour is asserted for the key interactions, and the remaining judgment calls are listed rather than silently assumed.`,
      },
      {
        title: "Mock the network so async stories are deterministic.",
        body: `Many components are async in disguise: a form posts and shows errors, a list loads and shows a skeleton, a search box debounces and suggests. A story for such a component needs controlled network responses, or it renders whatever a shared staging backend happens to return today. Mock Service Worker intercepts requests at the network layer inside the browser, so the component executes its real fetch code against handlers the story supplies.

The established setup initializes the worker once in the preview, then a story or component file declares handlers through parameters under the msw key, using the msw library's http handler builder and HttpResponse for status and body, with its delay helper when a loading state must be observable. The canonical story set for an async form is threefold: a success handler returning the created resource, a validation handler returning status 422 with field errors, and a server-error handler returning status 500 so the generic failure UI is exercised. Deterministic handlers make these stories fast, offline, and flake-free, and the test runner executes the same play functions against them in continuous integration.

Two failure modes deserve naming. First, a story that forgets its handler falls through to the real network or an unhandled-request warning; treat unhandled requests as failures, not console noise, because they mean the story tested an uncontrolled world. Second, mock shapes drift from the real API exactly as end-to-end route mocks do; keep handler bodies derived from the shared contract or fixtures, and let contract tests elsewhere police the real boundary.

The reward is that error states, the least-visited and most-broken screens in most products, become the easiest states to rehearse on demand.`,
      },
      {
        title: "Visual regression watches the pixels stories define.",
        body: `Logic and accessibility checks cannot see that a button's padding changed, a font failed to load, or a surface color drifted six shades. Visual regression fills that gap by comparing a screenshot of each story against an approved baseline image and failing when the difference exceeds a tolerance. Hosted services such as Chromatic store baselines, diff pull requests, and present before-and-after images for approval, while self-hosted setups capture story iframe screenshots with a browser tool in continuous integration and store the images as artifacts.

Either way the mechanics that decide quality are the same. Determinism first: disable animations, use a consistent viewport, seed or mask dynamic content such as timestamps and random avatars, and wait for fonts and images to settle before capture, or every run diffs noise and reviewers learn to approve blindly. Scope second: screenshot the states that carry design risk, meaning variants, sizes, themes, and loading and error appearances, rather than every exploratory story a developer created for controls.

Review third: a baseline change is a design change, so require the diff to be opened and acknowledged in the pull request, and when a token change intentionally restyles forty stories, that wide diff is correct signal to budget reviewer attention for, not a reason to loosen tolerance until it passes. Costs are modest and predictable, storage and review minutes, and the failure history is instructive: token drift that once shipped for weeks through email templates, admin tables, and invoices becomes a single reviewable image before merge. Visual regression does not replace interaction tests, because a screenshot cannot prove the button submits; it complements them by proving the button still looks like the button that was approved.`,
      },
      {
        title: "A design system is a product with Storybook as its shopfront.",
        body: `When a team publishes reusable components for other teams, Storybook stops being a local rehearsal room and becomes the product surface itself. Consumers browse the catalog instead of reading source, copy usage examples that definitely render, and pin a version whose prop tables and changelogs they can trust. That status imposes obligations a private storybook can skip.

Token documentation, meaning reference pages for colors, spacing, and motion with live swatches rendered from the same variables the components consume, so the documented palette cannot drift from the shipped one. Usage guidance with do and do not examples, because the most expensive misuse is a component used confidently for the wrong job. Deprecation policy announced in the story and changelog, ideally with a codemod or a mechanical migration note, and removal scheduled rather than eternal.

Ownership, named and staffed, because an unmaintained catalog actively misleads: it teaches retired patterns with total confidence. A contribution flow completes the picture: proposal, implementation with stories covering the state matrix and accessibility gate, documentation written for consumers, release with versioned notes. Measure the system the way a product is measured: active consumers on the current major version, storybook search failures reported by users, and the lag between a design token change and its documentation.

The anti-pattern to refuse is the gallery nobody owns, full of demos for internal experiments, which other teams quite reasonably treat as endorsed guidance.

> **Common traps.** Writing only a single "Default" story with short English placeholder text — missing overflows, RTL/long-name wrapping, dark-mode contrast failures, and disabled states.

**Quick self-check.** What types of UI bugs do visual regression snapshots catch that unit tests miss?`,
      },
    ],
    worked: [
      {
        title: "Worked example: the full Button state matrix.",
        body: `Build the catalog first, then let review happen against it. Stories: Primary, Secondary, Ghost, Destructive, Small, Large, WithIcon, Loading, Disabled, and a DarkTheme variant produced by a decorator that sets the dark data attribute on a wrapper. Args live on the meta export for the shared label, and each story overrides only what makes it distinct, so changing the default label updates every story at once.

Play functions carry the behavioural proof: the Loading story asserts the button is not enabled and that an element with status role is present; the Primary story clicks through a required onClick handler supplied in args and asserts a callback flag flipped, proving the click path reaches the consumer. The accessibility addon passes on all variants, including destructive red text on its surface at a measured contrast ratio above the threshold, which the addon reports per story rather than as a project average. Visual baselines capture every variant in both themes.

Cost accounting: roughly an afternoon to build, after which every future button change, including a one-word label edit, is regression-checked before a human reviewer spends attention. The alternative workflow, discovering the broken loading state during an end-to-end run three layers up, costs more by an order of magnitude and points at the wrong file.`,
      },
      {
        title: "Worked example: a form story proves its error path.",
        body: `Component: a sign-up form with email, password, and submit. Story one, FormSuccess: an MSW handler for the create-account POST returns status 201 with the new user, the play function types a valid email and a password meeting the stated rule by label, clicks submit by role, and asserts a status-role confirmation naming the account. Story two, FormValidationError: the handler returns status 422 with a field error for the email, the play function types a malformed address, submits, and asserts three observable facts: an alert-role summary is visible, the email input carries aria-invalid true, and document focus has moved to the summary, which is the behaviour a keyboard user depends on.

Story three, FormServerError: the handler returns status 500 and the play function asserts the generic failure message with a retry affordance, and no field is blamed. Each story runs in the test runner in continuous integration, so a regression in focus management fails with the story name in the log instead of inside a two-hundred-step browser journey. The page-level end-to-end suite then needs only the assembled journey, sign up and land on the dashboard, because the form's own correctness is already proven at component speed.

This division of labour is the practical meaning of the pyramid for interface code.`,
      },
      {
        title: "Worked example: themes and reduced motion as decorators.",
        body: `Requirement: every component must hold up in the brand theme, the dark theme, and for users who prefer reduced motion. Implementation as shared decorators in the preview: a theme decorator reads a story parameter and sets the corresponding data attribute on a wrapper element inside the providers, and a motion decorator adds a class that disables transitions and animations globally for that story. Stories opt in through parameters, so the DarkTheme variant of a card is one line of parameters over the default story rather than a forked component.

Verification: the accessibility addon runs under the dark parameters and catches a muted text token whose contrast passes on light surfaces and fails on dark ones, a defect class invisible to logic tests and usually discovered by a user. A play function in the reduced-motion story asserts that a spinner element carries the expected animation-play-state style or that a media-query-sensitive child renders its static fallback, whichever mechanism the component uses, so the preference is behaviour rather than hope. Visual baselines capture both themes for the states that carry text.

The general lesson is that environment is a parameter: theme, motion, viewport, and locale are axes a decorator can vary per story, and any axis left unvaried in stories will be varied in production by whoever has the most at stake.`,
      },
      {
        title: "Worked example: MSW handlers for success, 422, and 500.",
        body: `Setup once in the preview: initialize the mock worker before stories render, so every story starts with interception armed; a story without handlers then fails loudly on unhandled requests, which is the desired default. In the component stories file, import http and HttpResponse from msw and declare handlers under parameters. Success handler: http.post for the save endpoint returns new HttpResponse with a JSON body containing the saved identifier and status 201.

Validation handler: the same builder returns status 422 with a body listing the offending field and a human message, matching the real API error shape the contract tests enforce. Server handler: status 500 with a generic problem body, optionally delayed with the delay helper so the pending state, spinner visible and submit disabled, can be asserted by a play function that checks before the delayed response lands. Wire the play functions to the matching handler story, so the success assertion never runs against the error mock by copy-paste accident.

When the backend error shape changes, three places must agree: the real API, the handlers, and the fixtures derived from the contract. The cost of skipping the third story in the set is measurable in production history: error paths are exercised by real users during incidents, exactly when the team can least afford a broken retry button, so rehearsing them in stories is incident preparation disguised as documentation.`,
      },
      {
        title: "Worked example: triaging a token drift in visual diffs.",
        body: `Scenario: a designer adjusts the muted surface token for a calmer background, and the next morning forty stories show pixel diffs. Triage in order. First, open two or three diffs and confirm they share one visible cause, the surface hue, rather than a scatter of unrelated changes that would suggest a font or layout accident.

Second, check the pull request intent: if this branch is the token change, the wide diff is the expected blast radius and deserves a careful look at the highest-traffic components, cards, tables, and inputs, before approving baselines. Third, verify the downstream surfaces the token touches outside stories, such as transactional email templates and printed invoices, because those consumers do not appear in the catalog and historically are where drift hides for weeks. Fourth, approve baselines in the same pull request with a note naming the token change, so the new images and the code arrive together and the next diff has a clean reference.

Contrast case: the same forty diffs arriving on an unrelated feature branch means stop and bisect, because the cause is not in the branch description. The discipline that makes this work is treating baseline approval as a code review act with a name attached. Teams that bulk-approve unread diffs own a visual regression system that produces screenshots nobody believes, which is worse than none, because it converts a real signal into ceremonial green.`,
      },
      {
        title: "Worked example: wiring Storybook into continuous integration.",
        body: `Pipeline shape, cheapest checks first. Job one builds the static Storybook site from the exact commit, which catches story compile errors, broken imports, and decorator crashes before any browser launches. Job two starts a local server for the static build and runs the Storybook test runner against its URL; the runner visits every story, executes play functions, runs the accessibility checks configured as failures, and reports per story.

A practical command shape in the job script is npx test-storybook with the URL of the served static build as its argument, preceded by starting the static server in the background and waiting for it to answer. Job three captures visual baselines, either through the hosted service that triggered on the pull request or by screenshotting story pages with a browser tool and uploading-before-and-after artifacts on failure. Flake policy mirrors end-to-end practice: a story failing on timing gets a trace or the interactions panel output attached, a quarantine entry with an owner and deadline, and never a silent retry loop.

Report the gate at story granularity in the pull request summary, for example Button Loading play failed, FormValidationError a11y failed, so the author opens the exact scene instead of searching logs. The endpoint of this wiring is that opening a pull request proves, within minutes, that every component renders, behaves, passes accessibility rules, and still looks like itself, before any assembled page test runs at all.`,
      },
    ],
    exam: [
      {
        question: "Practice: what does a story prove that a unit test of the same logic cannot?",
        answer: `Practice answer: a story proves rendered reality: layout, theme tokens, contrast, focus visibility, animation behaviour, and interaction across enumerated states, observable by humans and diffable by machines. A unit test proves a function returns a value for given inputs and cannot see that the label is clipped, the error text is unreadable on dark surfaces, or focus never reaches the control. The two layers are complements: logic below, presence and behaviour at the component, assembled journeys at the top.`,
      },
      {
        question: "Practice: a story renders beautifully but its play function finds no button by role. First hypotheses?",
        answer: `Practice answer: the accessible name is missing or different from the assumption, because the control is icon-only without an aria-label, the visible text is split across child elements so the computed name differs, or the query is not scoped to the story canvas and matched Storybook chrome instead. Diagnose in the browser by inspecting the accessibility tree for the rendered story, then fix the component name or the query, in that order of preference, because a control assistive technology cannot name is a real defect the test just caught.`,
      },
      {
        question: "Practice: why configure accessibility violations as build failures?",
        answer: `Practice answer: violations such as unlabeled controls and insufficient contrast are objective defects with a cheap fix at authoring time and an expensive fix after assembling pages. A panel warning that nobody fails on decays into noise within weeks. Failing the build per story stops the defect at its source component, names the story in the log, and keeps the automated subset of accessibility honest, while manual keyboard and screen-reader judgment remains a listed, separate obligation automation cannot discharge.`,
      },
      {
        question: "Practice: visual baselines exist for eighty stories. A pull request shows eighty diffs. Approve?",
        answer: `Practice answer: only after establishing a single intended cause that explains the breadth, such as a reviewed token change whose branch description says so, and eyeballing the diffs on the highest-risk components plus downstream non-story surfaces like email. Eighty diffs on an unrelated branch means bisect and find the accident. Baseline approval is design approval with your name on it; bulk approval without a cause converts the whole system into ceremonial green.`,
      },
      {
        question: "Practice: a catalog has grown to nine hundred stories and reviews take hours. What shrank?",
        answer: `Practice answer: curation. Permutation stories, one-off experiments, and demos for dead features multiplied because creating a story was free and deleting one required courage. Restore signal by keeping one story per meaningful state varied one dimension at a time from defaults, moving exploratory playgrounds out of the gated catalog or marking them clearly, deleting stories for removed components in the same pull request that removes the component, and capturing visual baselines only for states that carry design risk.`,
      },
      {
        question: "Practice: when does a per-story decorator become a liability?",
        answer: `Practice answer: when it hides the component's real requirements. A decorator that supplies a forgiving context production never provides, or a global decorator that mounts half the application, lets stories pass in a world users never inhabit and slows every render. Keep global decorators minimal and universal, place component needs visibly at component level, and prefer a story that crashes without its true provider, because that crash is the documentation of a real dependency.`,
      },
    ],
    cheat: [
      "Stories are scenes: one per meaningful state, named for the state.",
      "CSF: default meta with args and argTypes, named story per state.",
      "Preview decorators supply theme, router, locale; keep globals minimal.",
      "Play functions: within canvas, userEvent realism, step narration.",
      "Imports: @storybook/test in v8, storybook/test in v9; check your version.",
      "Assert roles and outcomes, scope queries to canvas, never internal state.",
      "A11y addon as a build gate per story; keyboard passes stay manual.",
      "MSW in preview; handlers for success, 422, and 500 per async story.",
      "Unhandled requests are failures: uncontrolled worlds prove nothing.",
      "Visual regression: deterministic pixels, small scope, reviewed baselines.",
      "argTypes descriptions are API docs; required-prop changes break consumers.",
      "Design systems: Storybook is the product; assign an owner or retire it.",
      "Pipeline: build static site, run test runner, then screenshot gates.",
    ],
    recap: `Storybook is the rehearsal room where interface quality is decided at component scale. Each component enumerates its promised states as named stories built from a typed meta default with descriptive argTypes, rendered inside minimal preview decorators that supply theme, router, and locale honestly. Play functions convert scenes into tests by interacting realistically within the canvas and asserting role-based outcomes, the accessibility addon enforces objective rules per story in continuous integration while manual keyboard judgment remains explicit, MSW handlers make success and failure network states deterministic, and visual regression polices pixels against reviewed baselines.

For a design system the catalog becomes the shipped product surface with tokens, guidance, deprecations, and an owner. The unifying principle is economic: a defect found in a story costs seconds and one file, found in an assembled journey it costs a trace-reading expedition, and found by a user it costs trust.`,
    code: {
      title: "A form story with MSW error handler and play assertions",
      language: "typescript",
      code: `import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from '@storybook/test';
import { http, HttpResponse } from 'msw';
import { SaveForm } from './SaveForm';

const meta: Meta = {
  title: 'Forms/SaveForm',
  component: SaveForm,
  args: { initialName: 'Ada' },
  argTypes: {
    initialName: { control: 'text', description: 'Prefilled name shown in the field' },
    onSaved: { description: 'Called with the saved name after a 201 response' },
  },
};

export default meta;
type Story = StoryObj;

export const ValidationError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post('/api/profile', () => {
          const body = JSON.stringify({ field: 'name', message: 'Name is required' });
          return new HttpResponse(body, { status: 422 });
        }),
      ],
    },
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    await step('clear the name and submit', async () => {
      await userEvent.clear(canvas.getByLabelText('Name'));
      await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    });
    await expect(canvas.getByRole('alert')).toBeVisible();
    await expect(canvas.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
  },
};
`,
      explanation: `CSF3 shape with typed meta, an MSW 422 handler, and play assertions on alert role and aria-invalid. Syntax checked by parsing as TypeScript; it executes only with Storybook, the msw worker initialized in preview, and the real SaveForm component. In Storybook 9 the test utilities import moves to storybook/test.`,
    },
    diagram: {
      title: "Component quality loop in Storybook",
      caption: "Enumerate states, interact, check accessibility, diff pixels, then merge.",
      mermaid: `flowchart LR
 B[Build component] --> S[Stories per state]
 S --> P[Play interactions pass]
 P --> A[A11y gate green]
 A --> V[Visual diff reviewed]
 V --> M[Merge with evidence]`,
    },
  },
  "web-dev-testing-and-delivery-contract-and-api-testing": {
    intro: `Picture two kitchens sharing one pass-through window. Cooks on one side pin order tickets describing exactly what dish, which sides, and what allergy flags each plate needs; cooks on the other side build plates to the ticket. When the ticket and the plate disagree, nobody discovers it from the customer.

They discover it at the window, in seconds, while the dish is still warm. Contract testing is that ticket system for software services. A consumer, meaning the frontend or another service that calls an API, writes down concrete example interactions it depends on: when I send this request, I need that shape back.

The provider, meaning the service answering the request, must replay those examples against its real code and pass, in its own continuous integration, before it ships. Add a shared schema, the OpenAPI document that names every path, field, and type, and the ticket becomes machine-checkable in both directions. The subject of this topic is protecting the boundary where integration failures actually live, so teams deploy independently on different schedules, and a breaking change is caught by a diff in a pull request instead of by a mobile app parsing undefined at midnight.`,
    prereq: `Recall E2E Testing with Playwright for route-boundary mocks and their drift risk, and Storybook and Component Testing for network mocking inside stories. The single idea is that a mock is a claim about a partner system, and contracts make that claim checkable. If consumer-driven expectations, provider verification, or breaking-change classification is unfamiliar, revisit those earlier chapters before schema tooling here, because this lesson governs boundaries those chapters first exposed.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Schema contracts | OpenAPI / Zod defines exact request + response shapes | Single source of truth |
| Backward compatibility | Add optional fields; never rename/remove without deprecation | Old clients stay alive |
| Consumer-driven | Frontend declares fields it actually reads; backend CI verifies | Faster than full E2E |`,
    foundations: `Three terms carry the whole topic. A consumer is any client of an API: a web frontend, a mobile app, a partner service, a script. A provider is the service implementing the API. A contract is the executable agreement between them: example requests and the responses the consumer requires, recorded so both sides can test against the same artifact.

Consumer-driven contract testing, usually with the Pact family of tools, runs in a loop: the consumer's test harness makes requests to a mock provider, records the interactions it relied upon into a pact file, publishes that file to a broker, which is a versioned store, or to version control; the provider's pipeline fetches the pacts for its API, replays every interaction against the real service seeded into the stated provider state, and fails if any response breaks the recorded expectations. Schema-first testing uses an OpenAPI document as the shared artifact instead: request and response bodies are validated against declared schemas on the way in and out, a mock server can be generated from the same document, and a diff between the old and new schema classifies changes as additive or breaking. These approaches overlap and combine well: Pact encodes which parts consumers truly depend on, while OpenAPI describes the whole surface including parts no consumer exercises yet.

Around both sits API integration testing, where tools such as supertest drive the real application over HTTP with a test database, asserting status codes, authorization, pagination, and response shape. The test pyramid governs the economics: many unit tests, a solid layer of API and contract tests through real boundaries, and few browser journeys on top, because a browser test is the slowest possible way to learn that a field was renamed.`,
    concepts: [
      {
        title: "Test the requirement at the boundary that owns it.",
        body: `The discipline begins with a question per behaviour: where must this be observed to be true? Take the requirement that an active tenant member with task-edit permission can move a task to done, while a viewer cannot. A unit test of a pure permission function can prove the rule in isolation, quickly and for every role combination.

It cannot prove that any route actually calls that function, that the caller's tenant was resolved correctly, or that a denied request left the stored task untouched. Those need an API integration test: seed a tenant with an editor and a viewer, call the real endpoint as each, assert success for one and a forbidden status for the other, and assert the stored state changed exactly once and only for the editor. A contract test proves something different again, that the frontend's expectation of the response shape still matches what the provider emits.

A browser test proves the assembled journey a user sees, at the highest cost and with the vaguest failure location. Arrange, act, assert gives each of these its skeleton: arrange the seeded world, act through the boundary under test, assert the observable result and the important side effects, including the absence of change on denial. A suite designed this way reads as a list of requirements with evidence attached.

A suite designed by mirroring folders, one test file per source file, proves the code resembles itself and breaks cosmetically whenever internals move. The Notion backend-testing tutorial states the same principle as a cost model: place each assertion at the cheapest boundary that can truly prove the risk, and treat coverage of lines as a diagnostic footnote rather than the goal, because a line executed is not a behaviour verified.`,
      },
      {
        title: "Consumer-driven contracts record real expectations.",
        body: `In consumer-driven testing the consumer writes the first test, against a mock of the provider, and the interactions that pass become a pact file: a JSON record where each interaction names a provider state, meaning the minimum seeded world the request assumes, such as a user with identifier 42 existing; an upon-receiving description of the scenario; a with-request description of method, path, headers, and body the consumer will actually send; and a will-respond-with description of status, headers, and a body pattern the consumer requires back. Body patterns use matchers rather than exact values wherever the value is irrelevant, for example a string-like matcher for a display name whose content varies, an integer matcher for a counter, and exact values only where the consumer genuinely branches on them. That last point is the soul of the method: the contract records only what the consumer depends on, so the provider remains free to change everything else, including adding fields, reordering keys, and refactoring internals, without renegotiating.

Additive server fields are therefore safe by construction, and a provider that wants to remove a field the pact relies on learns about it from the consumer's own recorded test, not from an incident report. Publishing is versioned per consumer and provider version, and the broker, or a repository path in simpler setups, is the shared mailbox. The consumer side stays fast, because it runs against a lightweight mock in the consumer's own pipeline and can proceed in parallel with provider development.

The mock is not a fantasy the consumer invented; it is the recorded contract the provider must satisfy before the consumer's users are exposed, which is what makes parallel development safe rather than hopeful.

\`\`\`widget
{"kind":"middlewarepipe","preset":"onion"}
\`\`\`

**Try it.** Verify request/response schema contracts at the API boundary so breaking field renames fail in CI before frontend deploys break.`,
      },
      {
        title: "Provider verification replays the pact against reality.",
        body: `Verification is the provider's half of the loop and the part that converts a consumer's hope into a deployable guarantee. The provider pipeline fetches the pact files written for its API, starts the real service with test configuration, puts it into each interaction's provider state through a seeding hook, replays the recorded request, and compares status, headers, and body against the recorded expectations with matcher semantics. Provider states are the plumbing that makes replay deterministic: a function or a test-only endpoint that creates the exact user, tenant, or order the interaction assumes, using identifiers the pact names, so the replay does not depend on whatever data happens to be lying around.

Green verification means the provider can deploy without breaking any recorded consumer, and tooling around the broker, including compatibility checks often phrased as can-I-deploy queries over consumer and provider versions, lets a release pipeline ask whether this pair of versions is proven compatible before promoting. Red verification is equally valuable and arrives at the cheapest possible moment: a provider pull request that renames a field, narrows an enum, or tightens a status code fails its own pipeline with the interaction named, while the fix is still a conversation between two teams in working hours. Keep verification against the real service and its real database semantics; a provider test that mocks its own internals proves only that the mock is consistent with itself.

Publish verification results back to the broker with the provider version, so the evidence travels with the artifact and a later audit can answer which consumer expectations this exact build satisfied.`,
      },
      {
        title: "OpenAPI schemas make the whole surface checkable.",
        body: `Where Pact encodes sampled expectations, an OpenAPI schema describes the entire declared surface: paths and operations, parameters, request bodies, response bodies per status, and reusable component schemas with types, required fields, enumerated values, and nullability stated explicitly. That completeness buys four capabilities. Validation on the way in rejects malformed requests with a clear error before business logic runs, and validation on the way out in tests asserts that real responses conform to the document, including endpoints no contract test exercises yet.

Mocking becomes mechanical: a mock server generated from the schema lets a frontend proceed before the provider exists, knowing the mock and the eventual documentation are the same artifact. Linting with a ruleset tool such as Spectral catches ambiguous or invalid documents, inconsistent naming, and missing error responses in the pull request that introduces them. Diffing between schema versions classifies changes mechanically, which the next concept turns into a merge gate.

The schema also replaces wiki folklore, because it is versioned with the code and rendered into readable documentation for consumers. Honest limits remain. A schema validates shape, not meaning: a field can be a perfectly typed string carrying the wrong user's name, which is why authorization and behaviour tests still exist.

And a schema that nobody validates against implementations becomes aspirational fiction, so the value comes from the closed loop of validate-in, validate-out, mock-from, and diff-on-change, applied in continuous integration rather than remembered by authors.`,
      },
      {
        title: "API integration tests assert behaviour, not just shape.",
        body: `Shape checks are necessary and nowhere near sufficient, because most expensive API defects are behavioural: the wrong tenant's data returned in the perfect format, a duplicate charge after a timeout retry, a list that silently truncates at an undocumented page size. Integration tests that drive the real application over HTTP, commonly with supertest against an Express or similar app backed by a seeded test database, exist to assert those behaviours at the boundary where they can be falsified cheaply. The high-value assertion families recur across services.

Authorization matrix: unauthenticated requests get an authentication failure, authenticated members of another tenant get a forbidden or not-found result that does not leak existence, and role boundaries are tried from both sides. Response hygiene: bodies match the expected shape strictly enough to catch dangerous extras, because a response that gains a password hash or internal flag field through a careless serializer is a one-line accident with a long tail. Invariants under operations: pagination returns disjoint pages whose union is the collection, creation is either idempotent under a replayed key or correctly rejected as a duplicate, and update-after-delete follows the documented rule.

Failure behaviour: a downstream timeout produces the documented status and leaves no partial write. Performance budgets stay lenient but real, such as a list endpoint percentile ceiling that guards against cliff regressions without flaking on shared runners. Seed per test, clean per test, and run against a real database when semantics matter, because unique constraints, transaction behaviour, and query predicates cannot be proven against a fake that returns whatever the test hopes.`,
      },
      {
        title: "Breaking changes are a mechanical classification.",
        body: `A breaking change is any modification that can make a previously working consumer fail. Mechanically: removing an operation, path, or field; renaming a field; changing a type, such as a number becoming a string; tightening requiredness so a previously optional field becomes mandatory; narrowing an enumerated set by deleting a value consumers may receive; changing a status code on a success path; or altering authentication requirements. Non-breaking changes are additive in the relevant direction: new operations, new response fields, new optional request parameters, and new enumerated values, with the caveat that consumers must tolerate unknown enum values rather than assuming the list is closed, a robustness rule worth stating in the schema's consumer guidance.

The classification should be computed, not debated: schema diffing tools such as oasdiff compare the proposed document against the mainline version and report breaking findings, and a continuous integration gate fails the pull request on any finding unless the change carries a major version bump and a migration plan reviewed as such. URL version segments such as a v1 prefix are the common institutional home for unavoidable breaks, though the deeper rule is that breaking changes require consumers to move deliberately. The deprecation half of the discipline precedes any removal: emit the replacement alongside the old field, send Deprecation and Sunset headers announcing the date, watch usage telemetry for the old field, and delete only when measured usage reaches zero.

Teams that do this discover their consumers are knowable; teams that skip it discover their consumers in incident channels.`,
      },
      {
        title: "Mocks derived from contracts stay boring, on purpose.",
        body: `Every mock is a bet that the future real service will resemble today's fiction, and the bet loses silently unless something keeps repricing it. Contract machinery exists to make that repricing continuous and dull. Consumer tests run against the mock in the consumer pipeline, provider verification replays the same interactions against reality in the provider pipeline, and schema validation checks the unsampled remainder, so divergence has three separate chances to fail loudly before a user is involved.

Frontend-only mocking with a browser-layer tool such as MSW serves a complementary role: it lets component and page development proceed against handler fixtures that mirror the contract interactions, including success, validation-error, and server-error variants, at component speed. The discipline is to derive those handler bodies from the same fixtures or pact interactions rather than typing a plausible-looking payload from memory, because memory is where field names go to be misspelled. Schedule the reconciliation that pull requests cannot provide: a nightly provider verification against a staging deployment, a weekly schema-conformance run over a production-like dataset, and an alert when a consumer publishes a new pact major version without a matching provider verification.

Boring is the success criterion. Integration day, the historical ceremony where separately built halves meet and fail in public, is replaced by a pipeline that has been proving the seam every single build. When something does drift, the failure message names the interaction and the field, which converts an archaeology expedition into a one-line fix plus a conversation about which side owns the change.`,
      },
      {
        title: "Evolve schemas with expand, migrate, contract.",
        body: `Renaming a field is trivial in one codebase and a coordination problem across deployed versions, because during any rolling deployment old and new instances coexist, mobile clients lag months behind, and workers may process jobs written by yesterday's schema. The safe choreography is expand-and-contract, also phrased expand-and-migrate-and-contract. Expand: add the new field or representation alongside the old, in the schema and in storage, without removing anything, so every version can read and write something sane.

Migrate: deploy code that reads both forms and writes the new form, backfill stored data, and dual-publish in responses during a deprecation window, with headers announcing the sunset and telemetry counting old-field usage. Contract: only when telemetry shows consumers have moved and old instances are gone, remove the old representation in a later release. Job payloads and events follow the same rule, because a queue is a time machine that delivers yesterday's messages to today's code; version the payload or make handlers tolerate missing and extra fields.

Database migrations obey it too, since a migration that drops a column the still-running old version selects will break production during the deploy itself. Rollback honesty belongs here as well: reverting application code is easy, reverting a contracted schema is not, so the contract step is deliberately last and gated on evidence. The gate philosophy from continuous delivery is the spine under all of it: keep every change deployable and reversible until the final deliberate step, and let telemetry, not optimism, schedule that step.

> **Common traps.** Changing a JSON field from \`price: 499\` to \`price: "499"\` or renaming \`userId\` → \`uid\` without versioning — silently breaking mobile apps and partner integrations still on the previous build.

**Quick self-check.** Why are contract tests dramatically faster and more reliable than spinning up 8 microservices for end-to-end tests on every PR?`,
      },
    ],
    worked: [
      {
        title: "Worked example: frontend ships three sprints ahead of the backend.",
        body: `Situation: a product page needs a backend that will not exist for a quarter. The frontend team writes consumer tests against a mock provider for three interactions: list products, add an item to the cart, and search with a category filter. Each recorded interaction states its provider world, for example a catalog containing a seeded product, and a response pattern using matchers for volatile fields such as display names while pinning the identifiers and prices the cart math depends on.

The resulting pact file is published to the broker, and the same interaction bodies seed the frontend's browser-layer mock handlers, so component stories and page tests run against exactly the contract rather than a hand-typed approximation. When the backend team later implements from the OpenAPI document, their pipeline replays the published pact against the real service with seeded catalog data. First verification is green without a negotiation meeting, because the provider was handed executable requirements instead of a prose description.

Deployment order stops mattering: the frontend can ship once its contract tests pass against the mock, the provider can ship when verification passes, and the broker compatibility check answers whether the pair is proven. The counterfactual without contracts is the classic integration sprint, where hand-typed mocks disagree about a field name and both teams debug the seam instead of their own code.`,
      },
      {
        title: "Worked example: a rename caught by the schema gate.",
        body: `A pull request renames a response field from totalAmount to total_amount for naming consistency. The schema diff job compares against mainline and reports breaking findings, naming the affected operation and listing, from the broker, the mobile consumer whose pact depends on the old field. The author has three honest options, and the gate forces choosing one explicitly: keep the camelCase name, dual-publish both fields with a deprecation window, or bump the major version with a migration plan.

Dual-publish is chosen: responses emit both names, the schema marks the old field deprecated with a description naming the replacement and sunset date, and telemetry begins counting requests whose clients read the old field. Six weeks later the counter reaches zero for first-party clients and a residual trickle only from a dormant partner integration, which is contacted directly before removal. The contracted schema drops the old field in a major-versioned cleanup.

Total human cost: one redirected pull request and two scheduled follow-ups. Total cost avoided: a mobile release train breaking in the field. The worked lesson is that the gate does not merely say no; it converts an invisible coordination problem into a visible, schedulable task with an owner and an evidence source.`,
      },
      {
        title: "Worked example: provider verification fails on a narrowed enum.",
        body: `A provider cleanup removes the status value pending from an order-status enumeration, on the reasoning that the state is dead code. The schema diff alone might pass this as tidy, but provider verification replays a consumer pact whose recorded interaction expects a response body pattern that includes pending for an order in that state, and verification goes red naming the interaction. Investigation reveals the value is not dead: a reporting consumer aggregates orders by status and renders pending as its own bucket, and a mobile client shows a spinner state keyed on it.

The coordinated fix spans two deploys in contract-safe order: first the provider emits the replacement value processing alongside pending, consumers update their patterns to accept either, verification goes green on the broadened contract, and only then does a later release retire pending with telemetry at zero. Without the gate, the same change ships as dead-code removal and surfaces as permanent spinners for one order class and a reporting bucket silently emptying. Note the mechanism that saved the day: the consumer had recorded only what it depended on, so the failure was precise, naming the interaction, the field, and the value, rather than a generic integration test failure discovered weeks later.`,
      },
      {
        title: "Worked example: cross-tenant authorization proven over HTTP.",
        body: `Seed: tenant A with an editor user and a task; tenant B with a viewer user and no relationship to the task. Act over real HTTP with supertest-style calls against the running app and its test database. First, the editor of tenant A moves the task to done and receives success; assert the stored task status changed.

Second, the tenant B viewer requests the same task by its identifier; assert an authentication-stage pass but an authorization result that reveals nothing, and assert the stored task is unchanged. Third, an unauthenticated request receives an authentication failure before any tenant logic runs. Fourth, the editor replays the move with a stale expected version and receives the documented conflict result with no state change.

Each assertion uses the boundary that owns the risk: HTTP status and body for the contract, the seeded database for the side effect, and the absence-of-change check that turns a 403 response from theatre into evidence. A unit test of the permission function remains in the suite for the full role matrix at millisecond cost, but this integration layer is what proves the route actually consults it with the caller's tenant resolved from the session rather than from a client-supplied header. That distinction, policy defined versus policy enforced on the wire, is where real multi-tenant leaks live.`,
      },
      {
        title: "Worked example: strict shape checks catch a secret leak.",
        body: `A serializer refactor accidentally begins including an internal password-hash field in user responses. The unit tests still pass, because they test the service layer, and the browser tests pass, because the frontend ignores unknown fields. The API integration test that catches it asserts three things in one request: status 200, the body matches the public user shape with identifier and display name, and the hash field is explicitly undefined.

A companion schema validation against the OpenAPI response schema with additional properties forbidden would fail the same build from the other direction. The fix is at the serializer boundary, returning an explicit public DTO rather than spreading the stored record, and the regression test stays permanently. Generalize the pattern: for every resource, one integration test asserts the exact public field set, because field additions to responses are the most common unreviewed change in API codebases and range from harmless to credential-leaking.

Pair it with the inverse check on requests: a payload carrying an unexpected privileged field such as an administrator flag is either rejected or provably ignored, with a test naming which behaviour the API promises. Shape strictness feels pedantic until the first time it is the only layer between a refactor and a disclosure, at which point it reads as the cheapest insurance in the suite.`,
      },
      {
        title: "Worked example: deprecation driven by telemetry, not hope.",
        body: `Timeline for retiring a legacy pricing field. Week zero: the replacement field ships alongside it, the schema marks the old field deprecated with a sunset date one quarter out, and responses carry Deprecation and Sunset headers so well-behaved clients and partner tooling can see the deadline mechanically. Telemetry counts, per consumer identifier, how many responses still include the old field being read, proxied honestly by clients reporting the field they consumed or by gateway logs of negotiated versions.

Weeks one to ten: the owning team contacts the top remaining consumers by measured usage, not by who answers email fastest, and each migration is verified by that consumer's contract tests turning green against responses without the old field. A consumer that cannot migrate reveals itself early through the counters rather than late through an outage. Removal week: the contracted schema drops the field behind the major-version gate, provider verification replays every published pact and stays green because no recorded consumer depends on it, and the telemetry dashboard is annotated with the removal date for future archaeologists.

If usage refuses to reach zero, the sunset date moves with a written reason instead of the field vanishing on schedule into a partner's production incident. Deprecation done this way is a project with evidence gates; done by announcement alone it is a hope with a date attached.`,
      },
    ],
    exam: [
      {
        question: "Practice: why are consumer-driven contracts stronger than provider integration tests alone?",
        answer: `Practice answer: provider integration tests prove the provider satisfies its own expectations, while contracts prove it satisfies what consumers demonstrably depend on, recorded as executable interactions. The provider may refactor freely behind the contract, additions stay safe, and removals of relied-upon fields fail its pipeline with the consumer named. Integration tests remain necessary for behaviour and semantics; contracts add the cross-team promise that integration day historically failed to keep.`,
      },
      {
        question: "Practice: what exactly does provider verification replay, and against what?",
        answer: `Practice answer: it replays each recorded interaction, request method, path, headers, and body, against the real provider service running with its real persistence, after seeding the interaction's provider state with the exact fixtures the pact assumes, then compares status, headers, and body under matcher semantics. A fake provider verifies nothing about reality. Green results are published with the provider version so compatibility between specific consumer and provider versions becomes a queryable fact at deploy time rather than an assumption.`,
      },
      {
        question: "Practice: classify these changes as breaking or additive, with reasons.",
        answer: `Practice answer: adding an optional query parameter is additive. Adding a response field is additive. Removing a response field is breaking. Renaming a field is breaking even if the new name is better. Changing an identifier from number to string is breaking. Deleting one value from a status enumeration is breaking for consumers receiving it, while adding a value is additive only for consumers written to tolerate unknowns.

Making a formerly optional request field required is breaking. The diff tool computes this classification so the argument happens in the gate, not in an incident review.`,
      },
      {
        question: "Practice: a schema validates every response. Name two defect classes it still misses.",
        answer: `Practice answer: semantic defects, where a correctly typed field carries the wrong tenant's data or a stale price, and behavioural defects, where status codes are right but side effects happen twice or not at all after a timeout. Schema validation proves shape conformance across the whole surface; authorization matrices, invariant checks, idempotency replays, and contract interactions prove meaning and effect. The layers are complements, and confusing shape-green with correct is how well-typed leaks reach production.`,
      },
      {
        question: "Practice: design the safe sequence for renaming a stored and exposed field.",
        answer: `Practice answer: expand by adding the new field in schema and storage and dual-publishing it while marking the old deprecated with sunset headers and telemetry. Migrate by deploying readers that accept both forms, backfilling stored data, and moving consumers until measured old-field usage is zero, verified by their contracts passing without it. Contract by removing the old field in a later, versioned release only after old instances are gone. Reordering any step breaks a live version, which is why the sequence, not the field name, is the engineering content.`,
      },
      {
        question: "Practice: when is schema-first preferable to consumer-driven contracts, and when do you combine them?",
        answer: `Practice answer: schema-first fits a provider publishing a public or platform API to unknown consumers, where the document is the product and generative mocking from it is the point. Consumer-driven contracts fit known consumers with different deploy schedules, where recorded dependencies keep the provider free to change everything unrelied-upon. Most mature platforms combine them: OpenAPI as the whole-surface truth validated in and out with diff gates, and pacts as the sampled, consumer-owned subset that must never break.`,
      },
    ],
    cheat: [
      "Boundary first: cheapest test that can prove this exact risk.",
      "Pact loop: consumer records interactions, provider replays them green.",
      "Matchers record only dependencies; additions stay safe by construction.",
      "Provider states seed the exact world each interaction assumes.",
      "Publish verification with versions; ask can-I-deploy before promoting.",
      "OpenAPI: validate in, validate out, mock from it, lint it, diff it.",
      "Breaking means remove, rename, retype, narrow, or newly require.",
      "Gate breaking diffs in CI; version major with a migration plan.",
      "Deprecate with headers, telemetry, then delete at measured zero.",
      "API tests: auth matrix, cross-tenant denial, no state change on deny.",
      "Strict public shapes: catch leaked hashes and privileged extras.",
      "Expand, migrate, contract: old and new coexist until evidence says go.",
      "Contracts make integration boring; boring is the deliverable.",
    ],
    recap: `Contract and API testing replaces integration day with continuous, executable agreement. Consumers record the interactions they truly depend on, providers replay those interactions against real services seeded into the stated worlds and publish versioned verification results, and an OpenAPI schema validated on the way in and out, linted, mocked from, and diff-gated covers the whole surface the samples miss. Breaking changes are classified mechanically and refused by default, while additive evolution, dual-published aliases, deprecation headers, and measured zero-usage retirements let schemas change safely across rolling deployments and lagging clients.

Beneath the contracts, API integration tests assert the behaviours shapes cannot: authorization matrices with no-change-on-denial, strict public field sets that catch leaked internals, pagination and idempotency invariants, and lenient but real performance budgets. The result is teams deploying independently because the seam between them is tested on every build, from both sides, against reality.`,
    code: {
      title: "API boundary check: auth, strict shape, and schema conformance",
      language: "javascript",
      code: `import request from 'supertest';
import Ajv from 'ajv';

const ajv = new Ajv({ strict: false });
const userSchema = {
  type: 'object',
  required: ['id', 'displayName'],
  properties: {
    id: { type: 'integer' },
    displayName: { type: 'string' },
  },
  additionalProperties: false,
};
const validateUser = ajv.compile(userSchema);

export async function checkUserEndpoint(app, token) {
  const ok = await request(app)
    .get('/api/users/42')
    .set('Authorization', 'Bearer ' + token)
    .expect(200);
  if (!validateUser(ok.body)) {
    throw new Error('response violates schema: ' + JSON.stringify(validateUser.errors));
  }
  if (ok.body.passwordHash !== undefined) {
    throw new Error('response leaks a credential field');
  }
  const denied = await request(app).get('/api/users/42').expect(401);
  return { status: ok.status, unauthenticated: denied.status };
}
`,
      explanation: `One boundary function asserts three layers: real HTTP status through supertest, response conformance to a strict schema through Ajv, and authentication enforcement. Syntax checked with node --check as a .mjs file; executing it needs the supertest and ajv packages, a real app instance, and a valid token.`,
    },
    diagram: {
      title: "The pyramid and the contract loop, correctly oriented",
      caption: "Wide unit base, narrow E2E top; contracts guard the seams between independently deployed services.",
      mermaid: `flowchart TD
 U[Unit: many, fast] --> I[API integration: real DB and auth]
 I --> C[Contract verify: consumer pacts replayed]
 C --> E[E2E: few critical journeys]
 C -. records .-> B[Pact broker with versions]`,
    },
  },
  "web-dev-testing-and-delivery-load-testing-with-k6": {
    intro: `A bridge is not declared strong because it held one car. Engineers load it with trucks until it bends, watch exactly where the strain goes nonlinear, and only then stamp the weight limit everyone else trusts. Load testing is the same discipline for software: apply a defined, realistic amount of work, observe where latency starts to climb out of proportion, and name the capacity the system can honestly promise.

The tool here is k6, an open-source load generator from Grafana that executes JavaScript-like scripts on a fast runtime, drives thousands of virtual users from modest hardware, and reports latency percentiles, throughput, and error rates per journey step. The beginner mistake is hammering a health endpoint and celebrating a large requests-per-second number, which proves the load balancer can forward empty envelopes and nothing about the application. Like a bridge test, a k6 test must model the real load shape: who arrives, what journeys they run, how large their data is, and which shared resources they contend for.

This topic builds that craft end to end: stating a performance objective before measuring, scripting journeys instead of pings, choosing an arrival-rate model that cannot hide overload, reading percentiles and the knee where they bend, wiring thresholds so continuous integration fails a deploy that slips, and diagnosing the saturated resource by correlation and single-variable experiments rather than by hopeful tuning.`,
    prereq: `Recall Performance and Scaling from Production Engineering for distributions and bottleneck measurement, plus Observability and Reliability for percentiles under real traffic. E2E Testing with Playwright contributes thresholds and flake discipline. The single idea is offered load against capacity: latency behaviour changes at the knee, and averages hide it. If Little's Law, arrival rates, or soak behaviour is unfamiliar, return to Performance and Scaling first, because load scripts here assume measurement language already in hand.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Test types | Smoke · Load (expected peak) · Stress (find knee) · Soak (find leaks) | Each answers a different question |
| Thresholds | Fail CI if \`http_req_duration p(95) > 250ms\` or \`errors > 1%\` | Pass/fail must be automated |
| Think time | Include realistic user \`sleep()\` + varied IDs | Hammering 1 cached ID hides DB bottlenecks |`,
    foundations: `Performance vocabulary, defined once and used precisely. Latency is how long one operation takes from a defined start to a defined finish. Throughput is how many operations complete per unit time, such as requests per second. Concurrency is how many operations are in flight simultaneously.

Saturation is how close a constrained resource, a database connection pool, CPU, memory, a downstream quota, is to its usable limit. Capacity is the workload a system sustains while still meeting its correctness and performance objectives. Averages hide the user experience, so k6 reports percentiles: p50 is the median latency, p95 is the value at or below which ninety-five percent of observations fall, and p99 captures the slow tail of the worst one percent, which in a journey of ten calls is the call every user eventually feels.

Little's Law connects the quantities for a stable system: average in-flight work equals arrival rate multiplied by average time in the system. A k6 script exports an options object declaring executors and thresholds, and a default function that one virtual user runs repeatedly as an iteration; helper functions exported by name can be assigned to scenarios, which are named populations with their own load shape. Requests can be tagged, groups can wrap journey steps, checks assert business conditions per response, and custom metrics can record domain timings.

Runs happen locally for sanity, in cloud or distributed setups for large loads, and in continuous integration where threshold breaches set a failing exit status. Every run worth comparing must record its environment: code revision, instance sizes, pool sizes, dataset cardinality, cache state, and dependency versions, because an unrecorded benchmark cannot be reproduced or honestly compared.`,
    concepts: [
      {
        title: "State the objective before generating one request.",
        body: `Make it fast is not an objective; it is a mood. A testable objective names the journey, the load shape under which it is claimed, and the percentile and error budgets that define success, for example: at eighty requests per second of mixed storefront traffic against the staging topology, p95 for the product listing stays below three hundred fifty milliseconds, p99 stays below nine hundred, and the failed-request rate stays below half a percent, while queue waiting age for background exports remains below thirty seconds. Each clause earns its place.

The journey clause prevents optimizing an endpoint nobody uses while the checkout path degrades. The load-shape clause prevents a number measured at ten requests per second being quoted at production volume. The percentile clauses prevent an average from laundering a slow tail.

The error clause prevents a system that rejects overload quickly from posing as fast, because a rejected request counted as a fast success is the oldest benchmark cheat. Targets come from product agreements and user experience budgets, not from what the current build happens to achieve; measure first to learn the present, then set the objective as a product decision, then let thresholds enforce it. Also define what is measured as carefully as a contract would: server-side request duration, load-generator-observed response time, queue wait, or full user journey including think time are different quantities, and mixing them in one report produces confident nonsense.

A one-paragraph objective, recorded beside the script, is what turns a benchmark exercise into an experiment that can be falsified, repeated, and defended in a capacity review.`,
      },
      {
        title: "Percentiles reveal the tail averages conceal.",
        body: `Imagine one hundred users perform the same request. Ninety finish between one hundred twenty and two hundred milliseconds. Ten finish between four hundred and six thousand milliseconds, waiting on a contended lock or a cold cache shard. The average sits near a respectable three hundred, and every dashboard built on it glows green while a tenth of users experience a different product.

Percentiles exist to describe that distribution honestly: the median tells the typical experience, p95 tells the experience of the reliably unlucky, and p99 tells the experience of the user most likely to be writing the support ticket. Report them with their sample size and duration, because a p99 computed from twenty requests is a single observation wearing a percentile costume. Separate successful from failed observations as well: timeouts and rejections have latencies too, and excluding them flatters the tail precisely when the system is failing, so a run report should carry success latency distributions, failed-request rate, timeout counts, and dropped-iteration counts side by side.

Watch the percentiles diverge as load rises; the healthy signature is all percentiles rising gently together, and the saturation signature is p99 sprinting away from p50 while throughput plateaus, announcing queueing on some shared resource. In k6 output this appears across time-bucketed summaries, and thresholds on p95 and p99 turn the signature into a gate. The habit to build is reflexive: whenever anyone quotes a latency, ask which percentile, over how many requests, including or excluding failures, measured from where to where.

Four questions convert a vague fast claim into data.

\`\`\`widget
{"kind":"testinglab","preset":"load"}
\`\`\`

**Try it.** Drag Virtual Users from 20 to 700 to find the exact saturation knee where throughput plateaus and p95 latency spikes exponentially.`,
      },
      {
        title: "Little's Law sizes the invisible crowd.",
        body: `Little's Law states that for a stable system, average in-flight work equals throughput multiplied by average time spent in the system, written L equals lambda times W. If a service completes one hundred requests per second and each request spends an average of two tenths of a second inside, the average number in flight is twenty. The law's value is explanatory power about failure: when a dependency slows and average time in system rises tenfold at the same arrival rate, in-flight work rises tenfold with it, and the system must suddenly hold ten times the sockets, buffers, pending promises, and connection-pool waiters, even though the arrival rate never changed.

Saturation is often this crowd arriving, not customers arriving faster. The arithmetic also sizes the load generator itself. Under a constant arrival rate of two hundred requests per second with average service time of a quarter second, roughly fifty iterations are in flight at once, so the scenario must pre-allocate comfortably more virtual users than that, or iterations get dropped when no virtual user is free, and the measured load silently becomes less than the intended load; k6 surfaces dropped iterations as a metric precisely so this self-deception is visible.

Respect the assumptions: the law describes averages over a stable interval, and a system whose arrival rate permanently exceeds its service rate has no steady state, only a growing queue, which is itself the diagnosis the ramp test is designed to produce. Used this way, one multiplication converts a vague feeling that things get worse under load into a sized, checkable claim about pools, sockets, and memory.`,
      },
      {
        title: "Script journeys with think time, not pings.",
        body: `A load test is a hypothesis about production traffic, and a script that hammers a health endpoint hypothesizes a production made of health checks. Realistic scripts model journeys: a weighted mix where most virtual users browse, fewer fill carts, and a minority complete checkout, with each step checking business truth rather than mere status codes. A browse journey lists products, opens two details, and leaves.

A cart journey adds items chosen from a seeded catalog, updates a quantity, and views the cart. A checkout journey logs in as a per-virtual-user account, applies a test coupon, checks out with a sandbox payment instrument, and asserts an order identifier in the confirmation. Think time, implemented with sleep and randomized, separates requests the way humans separate them, because without it a virtual user issues the next request the instant the previous returns, manufacturing concurrency no human population produces and saturating the system at a fiction.

Payloads should vary across the seeded set, users should be unique per virtual user so per-account locks and caches do not either lie down or collide dishonestly, and dataset cardinality should resemble production: a catalog of three products fits in every cache and proves nothing about a catalog of thirty thousand. Tag requests by journey step so thresholds and reports slice checkout from browse, and wrap steps in groups so the summary reads as a story. The check that matters most is the business assertion inside the journey, because a load generator can drive a system into a state where every response is a fast, wrong, cached error page, and only checks on content catch it.`,
      },
      {
        title: "Arrival-rate models refuse to hide overload.",
        body: `Two load-generation philosophies produce different truths. In a closed model, a fixed population of virtual users loops: issue a request, wait for the response, think briefly, repeat. In an open model, requests arrive at a controlled rate regardless of how slowly the system answers, the way real users arrive at a door whether or not the queue inside is moving.

The closed model's flaw under distress is self-throttling: as responses slow, each virtual user issues fewer requests, offered load politely declines, and latency looks merely mediocre for a system that is in fact drowning, an illusion known as coordinated omission, where the generator and the system unconsciously collude to omit the worst delays. The open, arrival-rate model keeps offering the specified rate, queues form visibly where they form in production, and the saturation knee appears at its true location. k6 exposes this through executors such as constant-arrival-rate and ramping-arrival-rate, with preAllocatedVUs and maxVUs sized from Little's Law so the generator itself is never the bottleneck, and dropped iterations reported when it momentarily is. Choose the model from the production truth being claimed: browser populations with fixed session counts resemble closed models during session-based analysis, while API traffic, webhook floods, and retry storms are open systems and must be tested open.

When in doubt, run the arrival-rate profile for capacity claims, because it is the model that cannot flatter the system, and a capacity number that cannot flatter is the only kind worth stamping on the bridge.`,
      },
      {
        title: "Stages find the knee, the soak, and the ceiling.",
        body: `Load shapes over time answer different questions, and a serious programme runs each shape for its own question. A ramp or load test climbs gradually to the expected production peak and holds, proving the objective at the contracted workload. A stress test keeps climbing past the knee until error rates and tail latency announce the ceiling, which is valuable precisely because the pre-release knowledge of where failure begins lets operators set alerts and sheds before users find it.

A spike test jumps abruptly to a multiple of peak, validating that autoscaling reacts, queues drain, and no component falls over from the step change itself. A soak test holds ordinary load for hours, surfacing the slow failures no ramp can see: memory leaking a few megabytes per hour, connection pools drifting, caches growing unbounded, disks filling with logs. The knee is read from the percentile curves against offered load: throughput rising with latency roughly flat is the proportional region, then p95 bends superlinearly while throughput plateaus, and that bend names saturation of some shared resource.

Finding it is a measurement, not an opinion, and it moves when the bottleneck is fixed, which is the before-and-after evidence every optimization should produce. Between stage types, cool-down matters too: a ramp that returns to zero and stays there reveals whether latency recovers, distinguishing a system that sheds load and heals from one that stays poisoned by its own queues. Schedule these shapes by risk and cost, smoke on every relevant change, load nightly, stress weekly, soak before major releases, so the expensive questions are asked at the cadence their answers change decisions.`,
      },
      {
        title: "Thresholds turn measurements into merge gates.",
        body: `A dashboard nobody is forced to read is a diary, not a gate. k6 thresholds close the loop by declaring pass and fail conditions inside the script itself: percentile ceilings on tagged request durations, a ceiling on the failed-request rate, a floor on the business-check pass rate per journey, and ceilings on custom metrics such as queue-wait trend observations. When a threshold is breached at the end of the run, k6 exits non-zero, and continuous integration treats the job as failed, so a performance regression blocks promotion the same way a failing unit test does. Set thresholds from the objective paragraph, stepped slightly inside the contractual budget to leave margin for runner variance, and scope them by tag so checkout latency cannot hide inside a blended average made healthy by thousands of cheap browses.

Tune against reality over time: a threshold breached monthly by measurement noise trains the team to ignore it, so record the run-to-run variance of the staging environment honestly and set gates the environment can actually hold while still catching real cliffs, which are usually large. Pair the gate with artifacts: the summary output, the structured results file, and a link to the metrics dashboard snapshot travel with the build, so a red job carries its evidence rather than a bare verdict. Document the budget table beside the scripts, endpoint class, objective percentile, threshold expression, and owner, reviewed quarterly.

The cultural point matters as much as the mechanics: performance becomes an invariant the pipeline defends continuously, instead of a virtue rediscovered during incidents.`,
      },
      {
        title: "Diagnose the knee by resource, one variable at a time.",
        body: `When p99 cliffs at a known offered load, name the saturated resource before touching anything; the queueing lives where the flat telemetry line meets the ramp. The usual order of suspicion is instructive. First, connection pools: database or cache pool utilization pinned at maximum with queue depth climbing means requests wait for a connection before doing any work, and the fix may be pool sizing through a proper pooler, or more often fewer and cheaper queries per request.

Second, query cost and contention: an N-plus-one pattern, a missing index on the hot predicate, or lock contention shows as latency rising while CPU stays unremarkable. Third, application CPU pegged at one hundred percent across instances, where profiling, not replica count alone, distinguishes wasteful work from genuinely heavy work. Fourth, memory pressure: heap growth, long garbage-collection pauses, and throughput decay over a soak point at leaks or unbounded structures.

Fifth, downstream dependencies throttling or slowing, confirmed by stubbing the dependency in a repeat run and watching the knee move or vanish. Correlate k6 time series with server telemetry on one clock: pool active connections, queue ages, GC pauses, and provider error rates should bend at the same offered load that bends the percentiles. Then change exactly one variable, rerun the identical script against the identical dataset, and let the knee's movement verdict the hypothesis.

Two changes at once produce anecdotes; one change per run produces knowledge, and a capacity report assembled from such runs is defensible in a way a single heroic benchmark never is.

> **Common traps.** Load-testing a single hardcoded URL (\`GET /products/1\`) — Redis caches that one key at 100% hit rate and hides the fact that realistic varied traffic melts PostgreSQL.

**Quick self-check.** What does a 2-hour *soak test* catch that a 3-minute *stress test* completely misses?`,
      },
    ],
    worked: [
      {
        title: "Worked example: the checkout journey with a CI gate.",
        body: `Script shape: a default journey logs in as the virtual user's own seeded account, browses two products chosen from a shared catalog array, adds one to the cart, applies the test coupon code, checks out, and asserts an order identifier in the response JSON, with every request tagged by step. A think-time sleep between steps uses a small randomized range. The scenario uses a ramping arrival rate climbing to the storefront peak rate, holds long enough for steady-state percentiles, and pre-allocates virtual users generously above the Little's Law estimate so dropped iterations stay at zero.

Thresholds: checkout-tagged request duration p95 below seven hundred milliseconds, the overall failed-request rate below half a percent, and the business check rate for order confirmation above ninety-nine percent. Cadence: a ten-virtual-user smoke run on the pull request proves the script itself is sane, the full profile runs nightly against staging with production-shaped data volume, and the results summary is attached to the nightly build. Payoff in practice: an ORM change that turned coupon validation into repeated per-item queries pushed checkout p95 past the gate on the first nightly run, the deploy promotion stopped, and the fix landed before the regression reached a release candidate.

The gate's value was not the chart; it was that nobody had to be looking at the chart.`,
      },
      {
        title: "Worked example: finding the connection-pool ceiling.",
        body: `Ramp data: offered rate climbs, p95 holds near eighty milliseconds, then at roughly four hundred twenty requests per second p95 bends through six hundred and keeps climbing while completed throughput plateaus. Correlate before fixing: database metrics show active connections pinned at the pool maximum with sessions visibly waiting, and the application tier shows ordinary CPU, which rules the usual first guess in or out by evidence. The request path issues three sequential queries per request, so by Little's Law the pool must cover arrival rate multiplied by time spent holding a connection; at the knee the arithmetic says demand exceeds the configured maximum, and queueing for connections inflates time in system, which inflates demand further, the classic saturation spiral.

Intervention, one variable at a time: first fix the queries, eliminating the per-item round trips, and rerun the identical profile; the knee moves by a modest amount, evidence that query count mattered. Second, put a transaction-mode pooler in front of the database and raise the effective pool to the sized value the law dictates, rerun; the knee moves to roughly double the original offered rate at a p95 near three hundred forty milliseconds. Third, confirm correctness under the new ceiling with the journey checks at one hundred percent, because a faster wrong answer is not capacity.

The report records both runs, the dataset, and the pool arithmetic, so the next engineer inherits a sized system rather than a lucky configuration.`,
      },
      {
        title: "Worked example: a four-hour soak exposes a leak.",
        body: `Profile: constant moderate load, well below the known knee, held for four hours on staging. For three hours every percentile is flat and boring, which is the soak working as designed. In the fourth hour p95 drifts from three hundred to seven hundred milliseconds while throughput sags, and heap telemetry shows process memory growing roughly forty megabytes per hour in a near-linear climb.

A heap snapshot comparison identifies an unbounded in-process cache map whose entries were written with a time-to-live that the eviction path never enforced. The fix replaces the hand-rolled map with a bounded structure capped at a stated entry count with genuine eviction, and the soak reruns: six hours flat, memory stable within noise, percentiles unmoved. Had this shipped, the same growth rate reaches container memory limits on a weekly cadence in production, presenting as periodic restarts that look like flakiness until someone charts resident memory against uptime.

The generalizable lesson is that soak tests buy failure discovery at rehearsal prices: a leak found by a timer on staging costs a snapshot and a fix, while the same leak found by an on-call rotation costs a weekend and a postmortem. Schedule soaks before releases that touch caching, buffering, or connection handling, because those are the components whose failure mode is time itself.`,
      },
      {
        title: "Worked example: sizing virtual users with Little's Law.",
        body: `Design the arrival-rate scenario from the objective. Target offered rate two hundred requests per second. From a previous run, average service time at that rate is a quarter of a second. Little's Law predicts fifty iterations in flight on average, but averages lie by omission: bursts, slow steps, and ramp transients demand headroom, so pre-allocate several times the average, commonly two hundred virtual users, with a maximum ceiling above that for transient peaks.

Run a short calibration at the target rate and read the dropped-iterations metric; nonzero drops mean the generator starved itself and the measured system load was lower than offered, invalidating the run regardless of how healthy the percentiles look. Fix generator capacity, through allocation or by splitting the load across fewer, larger runners, and rerun until drops are zero across the steady state. Only then interpret latency: the server, not the harness, was the constraint.

This calibration step is the load-testing equivalent of zeroing a scale before weighing, and its cost is minutes. Teams that skip it publish capacity numbers for a load their generator never actually offered, and discover the discrepancy at the worst possible rehearsal, which is production traffic. Record the generator configuration in the run report beside the server configuration, because reproducibility includes the measuring instrument.`,
      },
      {
        title: "Worked example: spike behaviour and autoscaling recovery.",
        body: `Profile: steady load at the contracted peak, then an instantaneous jump to triple the rate for two minutes, then back to steady, with the scenario measuring not only the spike window but the recovery after it. Healthy signatures: during the spike the failed-request rate stays bounded by explicit load shedding rather than cascading timeouts, queue ages rise and then drain, autoscaling adds instances within its known reaction time, and after the step-down every percentile returns to its pre-spike band without operator intervention. Pathological signatures to hunt: latency that stays elevated long after offered rate falls, indicating poisoned queues or retry storms sustaining overload from stored work; instances that scale up but never down, indicating a stuck metric; and a downstream dependency whose throttling converts the spike into a multi-minute outage tail.

In one representative run the recovery tail exposed a retry policy whose backoff was effectively synchronized across clients, so shed load returned as a coordinated wave; jittering the backoff and capping retries shortened recovery from eight minutes to under two, verified by repeating the identical spike profile. The spike test's deliverable is a recovery-time number with a mechanism attached, which is the capacity statement incident responders actually need at 3 a.m.: not merely that the system bends, but how long it takes to stand back up.`,
      },
      {
        title: "Worked example: staging discipline for nightly load runs.",
        body: `Rules that keep a nightly load programme safe and believable. Target a dedicated staging environment shaped like production in instance sizes, pool sizes, and data cardinality, never production itself outside a rehearsed game day with communications and a kill switch. Seed idempotently before the run: unique per-run tenants and accounts, a catalog at production-like cardinality, and a cleanup step that deletes run data afterward so nightly runs do not slowly become the dataset they measure.

Scope secrets to the staging tenant and rotate the load accounts on a schedule. Cap the generator's footprint per job so a misconfigured script cannot become an accidental denial of service against shared infrastructure, and coordinate with whoever owns staging so a capacity run does not collide with another team's deploy. Attach three artifacts to every run: the summary output, the structured results file, and the environment record listing code revision, topology, pool sizes, and dataset size.

Gate promotion on thresholds, but review variance monthly: if the staging environment's baseline moves by more than the threshold margin, fix the environment or the margin before the gate loses credibility. Treat a red nightly load job with the same seriousness as a red production alert, because that is precisely the rehearsal bargain: discovery on a timer you chose, at a price you set.`,
      },
    ],
    exam: [
      {
        question: "Practice: why does an arrival-rate model reveal overload that closed virtual users hide?",
        answer: `Practice answer: closed virtual users self-throttle, issuing less work as the system slows, which flatters latency curves and hides queueing in an illusion called coordinated omission. An arrival-rate model keeps offering the specified rate the way real traffic arrives, so queues grow where they grow in production and the saturation knee appears at its true load. Generator-side, pre-allocate virtual users from Little's Law and confirm dropped iterations are zero, or the harness becomes the hidden bottleneck instead.`,
      },
      {
        question: "Practice: compute expected in-flight work and state what a slowdown does to it.",
        answer: `Practice answer: by Little's Law in-flight work equals arrival rate multiplied by average time in system, so one hundred fifty requests per second at four tenths of a second average means roughly sixty in flight. If a dependency stretches average time to two seconds at the same arrival rate, in-flight work climbs toward three hundred, multiplying socket, buffer, promise, and pool-wait pressure even though offered load never changed. That crowd growth is saturation arriving through latency rather than through arrivals.`,
      },
      {
        question: "Practice: your p95 looks excellent but p99 is forty times the median. Interpret and act.",
        answer: `Practice answer: a healthy median with a sprinting tail means a subpopulation of requests queues on a contended resource, such as a pool, a lock, a cold shard, or a slow dependency, while most requests avoid it. Act by slicing results by tag and step to localize which calls carry the tail, correlating with pool, lock, and dependency telemetry at the same load, then fixing that resource. Reporting the average or even p95 alone would certify a system a twentieth of users experience as broken.`,
      },
      {
        question: "Practice: distinguish load, stress, spike, and soak tests in one sentence each.",
        answer: `Practice answer: a load test proves the contracted objective at expected peak. A stress test climbs past the knee to find the ceiling and failure mode. A spike test jumps abruptly to prove reaction and recovery. A soak test holds ordinary load for hours to surface leaks, drift, and slow resource exhaustion.

Each answers a different capacity question, so substituting one for the others leaves a named class of failure undiscovered until production rehearses it uninvited.`,
      },
      {
        question: "Practice: thresholds exist yet deploys still ship regressions. List likely causes.",
        answer: `Practice answer: thresholds scoped to blended averages that let tagged checkout latency hide behind cheap traffic; thresholds set at the contractual budget with no margin for runner variance, producing noise engineers learn to bypass; datasets far smaller than production cardinality, so thresholds guard a fiction; runs against rebuilt artifacts differing from the promoted digest; and thresholds nobody owns, so breaches are acknowledged away. Each cause is a governance defect the budget table, environment record, and artifact discipline exist to prevent.`,
      },
      {
        question: "Practice: order your suspicion at a p99 cliff, and say how each suspicion is confirmed.",
        answer: `Practice answer: connection-pool saturation first, confirmed by pinned active connections and rising queue depth; then query cost and contention such as N-plus-one patterns or missing indexes, confirmed by database timing under the same load; then application CPU, confirmed by utilization pinned with throughput plateaued; then memory pressure and garbage collection, confirmed by heap growth and pause time; finally downstream throttling, confirmed by stubbing the dependency and watching the knee move. Change one variable per rerun, because simultaneous changes produce anecdotes instead of knowledge.`,
      },
    ],
    cheat: [
      "Objective first: journey, load shape, percentiles, error budget in writing.",
      "Latency, throughput, concurrency, saturation, capacity are different nouns.",
      "Quote percentiles with sample size; averages launder a suffering tail.",
      "Count failures and timeouts in the report; rejected is not fast.",
      "Little Law: in flight equals rate times time; slowdowns grow the crowd.",
      "Journey scripts with think time; health pings prove nothing.",
      "Arrival-rate models expose the knee; closed users self-throttle.",
      "Size generator virtual users above the Law estimate; watch dropped runs.",
      "Ramp proves peak, stress finds ceiling, spike proves recovery, soak finds leaks.",
      "Knee means p95 bends superlinear while throughput plateaus; name the resource.",
      "Thresholds by tag are CI gates; budgets documented per endpoint class.",
      "Seed production-shaped cardinality; unique users; cleanup every run.",
      "One variable per rerun against the identical profile; correlate telemetry.",
    ],
    recap: `Load testing with k6 is performance engineering as repeatable experiment. State the user-journey objective with its load shape and percentile budgets, script weighted journeys with think time, unique users, and business checks instead of health pings, and offer load with an arrival-rate model that cannot politely hide overload. Read percentiles with sample sizes and failure counts, size the generator and the system with Little's Law, and use staged shapes, ramp for the contracted peak, stress for the ceiling, spike for recovery, and soak for slow leaks, to locate the knee where tail latency bends.

Wire thresholds scoped by tag into continuous integration so regressions block promotion with evidence attached, and diagnose saturation in resource order, pool, queries, CPU, memory, downstream, changing one variable per identical rerun. The deliverable is not a heroic number but a defensible capacity statement: this workload, on this recorded environment, at these percentiles, with this recovery time, measured the same way every time.`,
    code: {
      title: "Arrival-rate checkout journey with tagged thresholds",
      language: "javascript",
      code: `import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const orderOk = new Rate('order_confirmed');

export const options = {
  scenarios: {
    checkout: {
      executor: 'constant-arrival-rate',
      rate: 200,
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 400,
      maxVUs: 600,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<700', 'p(99)<1500'],
    http_req_failed: ['rate<0.005'],
    'http_req_duration{step:checkout}': ['p(95)<700'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const sku = 'sku-' + (__VU % 50);
  const addRes = http.post('https://staging.example.com/api/cart/add', JSON.stringify({ sku: sku, qty: 1 }), { headers: { 'Content-Type': 'application/json' }, tags: { step: 'add' } });
  check(addRes, { 'add item returns 200': (r) => r.status === 200 });
  sleep(1);
  const buyRes = http.post('https://staging.example.com/api/checkout', JSON.stringify({ cartId: 'cart-' + __VU }), { headers: { 'Content-Type': 'application/json' }, tags: { step: 'checkout' } });
  const ok = check(buyRes, {
    'checkout returns 200': (r) => r.status === 200,
    'confirmation carries an order id': (r) => (r.body || '').indexOf('orderId') >= 0,
  });
  orderOk.add(ok);
  sleep(2);
}
`,
      explanation: `Constant arrival rate with tagged thresholds, business checks on the confirmation body, and generator headroom above the Little's Law estimate. Syntax checked with node --check as a .mjs file; executing it needs the k6 runtime and a reachable staging system, which is deliberately not claimed here.`,
    },
    diagram: {
      title: "Load experiment loop",
      caption: "Define the objective, offer the arrival rate, read the knee, change one variable, repeat.",
      mermaid: `flowchart LR
 O[Objective and journey] --> R[Ramp arrival rate]
 R --> M[Percentiles by tag]
 M --> K{Knee or gate breach}
 K -->|diagnose| F[Fix one variable]
 F --> R
 K -->|green| C[Capacity statement]`,
    },
  },
  "web-dev-testing-and-delivery-feature-flags-and-progressive-delivery": {
    intro: `A dam operator does not open every gate on the first dry morning of spring. Water is released in measured amounts, gauges downstream are watched after each increment, and a gate that produces alarming readings is closed again in minutes, without draining the reservoir back to the quarry it came from. Feature flags are those gates for software releases.

A feature flag is a named, remotely controlled switch in code: when the switch is off, the new behaviour is unreachable even though the code is already deployed; when it flips for a chosen slice of users, those users experience the new behaviour while everyone else keeps the old one. Progressive delivery is the operating discipline around the switches: deploy the code dark, expose it first to staff, then to a small percentage of real users chosen stably, watch error rates, latency, and business metrics against guardrails at each step, widen the circle on evidence, and reverse in seconds if the evidence turns. The intuition to keep is that deployment and release are different events that flags deliberately separate: deployment puts code in production, release decides who is affected by it, and rollout paces that decision.

Around that separation this topic builds the full craft, the flag taxonomy, stable percentage bucketing, ring-based promotion with automatic rollback, honest experimentation, tested kill switches for graceful degradation, schema-safe releasing drawn from continuous delivery practice, and the hygiene that keeps a powerful instrument from becoming permanent architectural debt.`,
    prereq: `Recall CI CD and Release Engineering from Production Engineering for deploy-versus-release separation, plus Contract and API Testing for expand-and-contract schema evolution. The single idea is that code can be present in production while its behaviour remains gated, small, and reversible. If flag lifecycle, cohort bucketing, guardrail metrics, or kill-switch testing is unfamiliar, revisit CI CD and Release Engineering first, because progressive delivery here applies that separation with measured exposure.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Deploy ≠ Release | Ship dark code behind a flag; enable for 1% → 10% → 100% | Instant rollback via toggle |
| Deterministic bucketing | Hash \`(userId + flagKey) % 100\` | Same user never flickers on refresh |
| Flag hygiene | Set an expiry date and delete flags after 100% rollout | Avoid dead-flag spaghetti |`,
    foundations: `The vocabulary, precisely. Deployment means placing a software version into an environment and starting it. Release means making a capability available to users. Rollout means progressively increasing the proportion of traffic or users receiving the new version. A feature flag, also called a feature toggle, is a named condition evaluated at decision time, typically in server code or at the edge, returning on or off for a given context such as a user, tenant, or request.

Evaluation inputs beyond a global switch include percentage rollouts, attribute rules such as plan or region, and explicit allow and deny lists. Providers span hosted services such as LaunchDarkly, Unleash, Flagsmith, and PostHog feature flags, as well as homegrown implementations backed by a configuration table and a short-lived cache. The continuous delivery spine under progressive delivery matters as much as the switch: build one immutable artifact from one source revision, test that exact artifact, promote the same digest through staging and production rather than rebuilding per environment, keep database and message-schema changes backward compatible while old and new versions coexist, and verify post-deployment behaviour with user-facing signals rather than process liveness alone.

Flags then sit on top of that spine as the release control plane, deciding exposure per user while the artifact identity stays fixed and auditable. Every flag carries metadata that good practice treats as part of the feature itself: an owner, a purpose class, a creation date, and for temporary flags an expiry date, because a switch without an expiry is a decision to keep two code paths forever.`,
    concepts: [
      {
        title: "Deploy dark first; release is a separate decision.",
        body: `The foundational move is separating the day code arrives in production from the day users feel it. Merging a finished feature behind a flag that is off for everyone looks like caution theatre until the first incident it prevents: a defect ships to production unreachable, is discovered by its flag-off tests and staging verification, and is fixed by a follow-up deploy that changes nothing for users, so the release calendar and the incident channel never meet. The separation buys three concrete capabilities.

Rollback becomes a flag flip measured in seconds instead of a redeploy measured in tens of minutes, and it works even when the bad code cannot build or migrate. Exposure becomes addressable, so staff, beta tenants, a hash-selected percentage, or a single enterprise customer can receive the behaviour while the general population waits. Experimentation becomes possible on the same machinery, because assignment and measurement hook into the same evaluation point.

The continuous delivery framing sharpens the point: an immutable artifact promoted unchanged from staging to production is the thing being gated, so evidence gathered before release, contract verification, smoke journeys, and migration compatibility, remains valid at the moment the flag opens, since the bytes did not change between evidence and exposure. Teams that rebuild per environment or hand-edit production configuration after testing surrender that property and should expect the flags to disappoint them, because a gate on an untested artifact is decoration. Deploy dark is therefore not an extra step added to releasing; it is the precondition that makes releasing a dial instead of an event.`,
      },
      {
        title: "Classify the flag, or it will classify you later.",
        body: `Four flag species recur, and confusing them causes most flag pain. Release flags guard unfinished or unreleased behaviour in production and are temporary by definition: they are born with an expiry date and die when rollout completes and the guarded branch becomes the only path. Operations flags are permanent-ish safety controls, kill switches and degradation toggles wired to runbooks, such as disabling a recommendation panel, forcing read-only mode during a database incident, or turning off an expensive export.

Experiment flags assign users to a treatment and control for measurement and die when a decision is taken, whatever the decision is. Permission flags encode entitlement, such as a capability included in a paid plan, and are long-lived because they express business policy, though mature organizations eventually move entitlement truth into a dedicated service and let flags merely mirror it. Classification matters because each species has different ownership, review rigor, and death criteria: a release flag without an expiry is debt accruing interest in branch complexity, an operations flag buried without a runbook link will not be found during the incident it exists for, and an experiment flag left running after the decision contaminates later measurements.

At creation, record species, owner, purpose in plain language, and for release and experiment flags the expiry or decision date, then enforce the cheap mechanical part in tooling, such as a repository lint that warns on code references to expired release flags. Naming carries the classification into readability: team-feature-purpose names age well, while temporary-looking names invite exactly the permanence they disclaim.

\`\`\`widget
{"kind":"testinglab","preset":"flags"}
\`\`\`

**Try it.** Engage the Kill Switch to see how decoupling deploy from release turns off a broken feature in 200 ms without waiting for a 10-minute redeploy.`,
      },
      {
        title: "Bucket users stably, evaluate close to the decision.",
        body: `Percentage rollouts must give each user a stable answer. The standard mechanism hashes a stable key, typically the user identifier combined with the flag key, into a uniform numeric bucket and compares it against the rollout percentage; the same user therefore lands in the same cohort on every session, device, and request, which prevents flickering interfaces, contaminated experiment arms, and split-brain caches where one request sees the new checkout and the next sees the old. Random-per-request assignment fails all three embarrassingly, and random-per-session assignment fails them across exactly the session boundaries where users compare notes.

Attribute targeting layers on top: eligibility rules on plan, region, or tenant kind narrow who is even bucketed, allow lists pull named testers in regardless of percentage, and deny lists hold named accounts out regardless of eligibility, with deny evaluated before allow in any sane precedence because a safety exclusion must beat an inclusion convenience. Where evaluation happens trades freshness against latency and availability. Server-side evaluation with a short cache time-to-live, commonly seconds to a minute, gives consistent decisions and keeps targeting attributes off the client; edge evaluation suits routing-level decisions; client-side evaluation suits interface-only toggles but must never be trusted for entitlement or safety decisions, because anything the browser decides, the browser can be made to decide differently.

Log which flag version decided, without logging sensitive attribute values, so incident timelines can reconstruct exposure. A flag system that cannot answer who saw what, when, is a release mechanism that has discarded its own evidence.`,
      },
      {
        title: "Promote through rings gated by guardrail metrics.",
        body: `Progressive exposure proceeds in rings, each ring a larger, more representative population admitted only when the previous ring's evidence passes predeclared gates. A typical ladder runs staff, then an opt-in beta cohort, then small hash percentages of the general population such as five, then twenty-five, then fifty, then everyone, with observation windows scaled to ring size and risk, from tens of minutes for staff to overnight or a full weekly cycle for large rings. Gates compare the exposed cohort against the unexposed baseline on guardrail metrics: error rate delta within a declared tolerance, tail latency within a declared percentage, and the business metric the change intends to move measured without demanding it improve at every intermediate ring.

Fast feedback metrics like errors and latency gate ring-to-ring promotion; slower business metrics gate only the final full-release decision, because a five-percent cohort rarely has the sample size to judge conversion honestly. Automation belongs at the rollback edge: a burn-rate alert on the cohort error budget triggers automatic flag closure or deploy halt without a human waking to perform the mechanical step, while humans retain the judgment calls and the postmortem. Rehearse rollback quarterly by flipping a test flag in staging and timing the full loop, because an untested kill path is folklore with a dashboard.

The rings also absorb the schema dimension of releasing: expand the data model compatibly, deploy code that reads both forms behind the flag, backfill, enable, and only contract after old versions retire, so no ring ever meets data its code cannot read.`,
      },
      {
        title: "Run experiments as decisions, not decorations.",
        body: `An experiment flag creates two populations, treatment and control, assigned stably by the same hashing discipline, and the experiment exists to answer one registered question under guardrails. Write the hypothesis before exposure: this shorter onboarding increases seven-day activation by a stated amount, because a named friction is removed. Declare one primary metric, the activation rate, and guard metrics that must not degrade, such as support contacts, refund rate, and retention, because a winning primary bought by harming guards is a loss wearing a trophy.

Size the experiment for the smallest effect worth detecting, using the baseline rate and a minimum detectable effect, and accept the consequence that most teams are underpowered at the sample sizes their enthusiasm assumes; an underpowered experiment that declares victory on noise teaches the organization to ship superstition with a chart attached. Run to a fixed horizon covering a full weekly traffic cycle, resist mid-course peeking that stops early on a lucky spike, and analyse by assigned cohort rather than by who happened to convert, the intention-to-treat principle that keeps self-selection from masquerading as effect. Segment analyses afterward are exploratory hypotheses for the next experiment, not verdicts.

Ethical guardrails precede statistics: never withhold material value or impose known harm on a control arm to manufacture a clean read, and stop on guardrail breach regardless of the primary trend. Close every experiment with a written decision, ship, iterate, or kill, and retire the flag, because an experiment that ends without a decision was a decoration consuming traffic.`,
      },
      {
        title: "Kill switches are incident equipment; test them.",
        body: `For each dependency or subsystem whose loss production must survive, there should exist a tested switch that degrades gracefully rather than failing catastrophically. The catalogue writes itself from the dependency graph: recommendations off falls back to an editorial list, search suggestions off falls back to a plain input, a payment upsell off falls back to the direct checkout path, a heavy export off returns a clear queued-or-unavailable message, and a data-layer incident flips the product to read-only with an honest banner instead of error pages. Each switch needs four properties to be real equipment rather than aspiration.

It evaluates server-side with a cache lifetime short enough that a flip lands in well under a minute. It is linked from the alert and runbook that will send a human looking for it at the worst hour of their week, with the exact expected user-visible effect spelled out. It can be triggered automatically by a threshold, such as an error-rate rule opening the toggle while the on-call is still being paged.

And it is exercised on a schedule, a staging flip monthly and a production game-day flip for the highest-stakes switches, because the first time a kill switch is pulled should not be the incident it was built for. Degradation design is the companion discipline: every switch-off state must be a designed experience, tested in stories and end-to-end runs, since a fallback that renders a broken layout converts a controlled degradation into a second incident. Organizations learn their real architecture from which switches exist, by dependency, with owners; a dependency without a switch is an unpriced risk the roadmap has chosen not to see.`,
      },
      {
        title: "Ship schema and code changes that old versions survive.",
        body: `Progressive delivery meets data through compatibility windows. During any rollout, and for as long as lagging clients exist after it, at least two application versions and one stored representation must coexist without either breaking. The expand-and-contract sequence from contract testing is the release-side expression of the same rule.

Expand the schema additively, a new column, field, or message version alongside the old. Deploy writers that write both forms and readers that accept both, behind a flag so the dual-write path itself rolls out through rings. Backfill and verify with checksums or counts, then flip reads to the new form by flag.

Contract, removing the old form, only after telemetry and deployment records prove old versions have retired and the flag's dual path can be deleted entirely. Message payloads obey the identical choreography, because queues deliver yesterday's jobs to today's workers; handlers must tolerate missing new fields and ignore unknown ones until the contract step. Rollback honesty must be designed in advance: reverting to the previous artifact is trivial while the schema is still expanded, and becomes progressively impossible after contraction, so the point of no return is a deliberate, recorded decision, not an accident of deploy order.

The immutable-artifact discipline completes the picture: the same digest that passed staging verification is the digest whose flag opens in production, with migration jobs run as controlled, logged steps and post-deploy verification watching user-facing signals, error ratios, tail latency, queue age, and a synthetic critical journey, for as long as delayed failures plausibly hide.`,
      },
      {
        title: "Hygiene is the feature: retire flags on schedule.",
        body: `Every flag is a branching debt instrument: it promises control now in exchange for two code paths, two test matrices, and a permanent question in every future reader's mind about which path is real. Unmanaged, flags accumulate until reviewers cannot tell which combinations production uses, experiments underpin decisions nobody remembers, and a cleanup that should take an afternoon takes a quarter of archaeological excavation. The controls that work are mechanical rather than exhortative.

Require an owner and, for release and experiment flags, an expiry at creation, enforced by a lint or provider rule that warns as expiry approaches and blocks new references after it passes. Cap concurrent release flags per service at a small number, forcing prioritization instead of parallel indecision. Audit quarterly with a simple ledger: flags created versus retired per month, the oldest active temporary flag, and nested-flag depth, since branching beyond two levels of nested conditions collapses readability regardless of tooling.

Retirement itself has a standard choreography: at full rollout, delete the flag configuration, collapse the conditional to the winning branch, delete the losing code and its tests, and verify with the same suite that guarded the rollout, in a single reviewed pull request per flag or a batched cleanup with per-flag commits. Log flag evaluations, minus sensitive attributes, into traces during rollout so support can answer whether a given user's session took the new path. The target culture is visible in one ratio: retirements tracking creations, release by release, until shipping a feature and deleting its flag are simply two halves of the same definition of done.

> **Common traps.** Leaving 80 permanent release flags scattered across the codebase forever — creating $2^{80}$ untested code paths and subtle interaction bugs.

**Quick self-check.** Why must percentage rollouts hash \`(userId + flagKey)\` rather than calling \`Math.random() < 0.1\` on each request?`,
      },
    ],
    worked: [
      {
        title: "Worked example: checkout redesign through the rings.",
        body: `The new checkout is merged dark and deployed as the same immutable artifact that passed staging. Ring one, staff for a week: clean checkouts, and one tax-jurisdiction rounding defect found by an engineer in the test cohort before any customer could. Ring two, an opt-in beta of a few hundred accounts: conversion initially reads three percent lower, investigation isolates the same tax edge for one region, fixed and redeployed through the same rings rather than jumped to full.

Ring three, five percent hash cohort: error rate and tail latency within gate tolerances against the control baseline, conversion neutral within noise. Ring four, twenty-five percent: conversion up meaningfully, p95 latency down by a visible margin, guard metrics flat, so fifty and then one hundred percent follow over the next windows. The release-flag cleanup task was created when the flag was born, and in the release after full rollout the conditional collapses to the new path, the old checkout code and its branch tests are deleted, and the flag is removed from the provider.

Elapsed time, three weeks of uneventful promotion, replaced the historical alternative of a single launch weekend whose blast radius was the entire customer base. The tax defect makes the pedagogical point without embellishment: it was always in the code; the rings merely decided who got to meet it first, and the answer was people who file bugs instead of chargebacks.`,
      },
      {
        title: "Worked example: automatic rollback on an error spike.",
        body: `A new pricing engine promotes to twenty-five percent. Within minutes the cohort five-hundred rate doubles relative to baseline, from two tenths of a percent to half a percent: small numbers, unambiguous signal, because the guardrail was declared as a relative delta rather than an absolute panic threshold. The burn-rate rule fires and the pipeline's rollback hook closes the flag to the previous cohort without human dispatch; the elevated population drains back to the proven path in roughly three minutes, and the alert that pages a human arrives after the mitigation, carrying the timeline as evidence rather than as a request for action.

Postmortem finds a rounding error for zero-decimal currencies, present in a fraction of calculations, invisible in staging fixtures that never included such a currency. The fix ships through the same ring ladder, staff first, then the cohort sizes, reaching full a day later with the currency case added to the fixture set. Two design choices made this boring: the gate was relative and predeclared, so nobody debated whether half a percent was worth stopping for, and the rollback artefact, closing a flag, had been rehearsed, so the mechanism worked under pressure.

A team that debating thresholds during the spike has already spent its scarcest resource, attention, on arithmetic.`,
      },
      {
        title: "Worked example: a null experiment result, honoured.",
        body: `Question: does the hero call-to-action Start free outperform Get started on signup clicks? Pre-registered primary metric is click rate from a baseline near twenty-two percent; power analysis for detecting an eight percent relative lift at conventional power requires roughly twelve thousand visitors per arm, so the experiment is scheduled for two full weekly cycles and not peeked at mid-course. Guard metrics are bounce-to-signup completion and support contacts, both flat.

Result: treatment ahead by about two percent relative with a confidence interval comfortably spanning zero, p near 0.27. Decision recorded in the experiment log: keep the brand-consistent copy, note weak evidence of no material difference, and retire the flag. The next experiment is scoped to the value proposition line above the button, where the team believes a real effect could live.

The cultural payload is the point of the exercise: a null result published internally, with its power calculation attached, teaches the organization that experiments are instruments for learning rather than ceremonies for ratifying the loudest opinion. Teams that bury nulls eventually run only experiments designed to succeed, and their dashboards become applause machines disconnected from revenue.`,
      },
      {
        title: "Worked example: expand-and-contract for a renamed field.",
        body: `Release sequence for renaming a stored price field across API, database, and queued jobs. Step one, expand: add the new column and schema field, deploy readers accepting both and writers writing both, behind a flag defaulting off for write-migration, and roll through staff and small cohorts, watching divergence counters that must read zero. Step two, backfill: a resumable job copies and verifies values row by row, with counts reconciled before proceeding, while the flag still gates any read switch.

Step three, migrate reads: flip the read flag through the rings, API responses dual-publish old and new names, deprecation headers announce the sunset, and contract telemetry counts legacy consumers. Jobs already queued carry the old payload shape, so handlers tolerate both forms throughout the window. Step four, contract: only when old instances measure zero and telemetry confirms consumers moved, a follow-up release drops the old column and field, removes dual-write code, and deletes the migration flags.

Rollback remains trivial until step four and is explicitly recorded as the point of no return. The alternative, a single migration in the deploy that also renames the API field, breaks the still-running old replicas mid-rollout and any queued job written before it, converting a routine rename into the incident the sequence exists to prevent.`,
      },
      {
        title: "Worked example: pulling the recommendations kill switch.",
        body: `Scenario, 2 a.m.: the recommendation service begins returning stale, expensive responses and tail latency climbs across the storefront. The runbook linked from the latency alert names the operations flag recommendationsEnabled, its owner, and the designed fallback: an editorially curated static list served from cache, with a story and end-to-end test already covering that exact rendering. The on-call flips the flag, samples propagation at the declared cache lifetime, and watches storefront p95 return to baseline within minutes while the recommendation service is investigated in daylight.

Post-incident review finds the switch worked because it had been pulled in staging the previous month, where the fallback layout promptly revealed a spacing defect that was fixed then, not during the outage. Follow-ups are mechanical: the alert gains a direct link to the flag, automatic opening of the switch on a sustained error rule is ticketed, and the synthetic journey gains an assertion that the curated fallback is what renders when the flag is off. This is graceful degradation as designed behaviour rather than improvisation: the product becomes slightly less personal for a few hours and remains entirely trustworthy, which is the correct trade and, crucially, a pre-decided one.`,
      },
      {
        title: "Worked example: retiring a flag in one clean pull request.",
        body: `At full rollout of a search-results ranking change, the cleanup pull request performs the whole choreography: the flag configuration is deleted from the provider, the conditional in code collapses to the winning branch, the losing ranking path and its flag-parametrized tests are removed, and the surviving tests are rewritten to assert the behaviour directly rather than through a switch that no longer exists. The diff is reviewed against the rollout record, which shows one hundred percent exposure for a full weekly cycle with guardrails green, so the deletion is evidence-based rather than freshness-based. A repository lint rule that forbids references to the retired flag key is added in the same change, preventing resurrection by copy-paste from an old branch.

The quarterly ledger updates: one creation from months ago, one retirement now, ratio healthy. Contrast with the failure mode this prevents: two ranking paths surviving into the next redesign, where a new engineer reasonably asks which path production uses, finds a boolean defaulted one way in code and configured the other way in a provider nobody owns, and ships a fix to the dead path. Flag retirement is unglamorous, mechanical, and celebrated in exactly the way load-bearing routine work deserves: by noticing, months later, that nobody can remember where the flag bodies are buried, because there are none.`,
      },
    ],
    exam: [
      {
        question: "Practice: deployment succeeds and dashboards glow, yet users complain. Which distinctions failed?",
        answer: `Practice answer: deployment, release, and rollout were conflated. Containers healthy proves processes live, not that the exposed behaviour is correct, fast, or wanted by the cohort seeing it. The missing pieces are release control through flags on the tested immutable artifact, post-deploy verification of user-facing signals such as error ratio, tail latency, queue age, and a synthetic critical journey, and ring gates comparing exposed against baseline cohorts, so exposure expands on evidence rather than on a green deploy job.`,
      },
      {
        question: "Practice: why must percentage assignment hash a stable key rather than roll dice per request?",
        answer: `Practice answer: per-request randomness makes the same user flicker between variants across requests, sessions, and devices, breaking interface continuity, experiment assignment, and cache coherence, and making support conversations incoherent. Hashing user identifier plus flag key into a uniform bucket gives stable, uniformly distributed, reproducible assignment with no lookup service. Eligibility rules and allow or deny lists then layer policy on top of the stable cohort without disturbing it.`,
      },
      {
        question: "Practice: an experiment shows a promising primary lift but refunds doubled. Ship or kill?",
        answer: `Practice answer: stop and treat the guardrail breach as the result. Guard metrics exist precisely to veto wins purchased by harming retention, refunds, support load, or trust, and predeclaring them is what makes the veto legitimate rather than a mid-flight opinion change. Investigate the mechanism linking the lift to refunds, fix or redesign, and rerun as a new experiment if the hypothesis survives. Shipping on the primary alone converts measurement into marketing.`,
      },
      {
        question: "Practice: name the four flag species and the death criterion of each.",
        answer: `Practice answer: release flags guard unreleased behaviour and die at completed rollout by branch collapse. Operations flags are durable safety switches and die only when the dependency or failure mode they guard is itself retired. Experiment flags die at a recorded decision, ship, iterate, or kill.

Permission flags encode entitlement and die by migration into an entitlement service when policy outgrows a switch. A flag whose species and death criterion cannot be stated at review is debt being issued without terms.`,
      },
      {
        question: "Practice: sequence a safe rename of a database field exposed by the API and carried in queued jobs.",
        answer: `Practice answer: expand additively in schema and storage, deploy readers of both forms and dual writers behind a flag through the rings, backfill with reconciliation, flip reads by flag while dual-publishing responses with deprecation headers and telemetry, keep job handlers tolerant of both payload shapes until the queue drains, and contract by removing the old form only after measured usage and old-version counts reach zero. The contraction is the recorded point of no return; everything before it rolls back by flag or artifact.`,
      },
      {
        question: "Practice: the flag count doubles every quarter while features ship on time. Why worry?",
        answer: `Practice answer: creations outrunning retirements means branching complexity, doubled test matrices, and exposure states nobody can enumerate, compounding until changes are made to dead paths and incidents cannot establish which path a user took. The controls are expiry at creation enforced mechanically, caps on concurrent temporary flags, quarterly audits of age and nesting depth, evaluation logging, and retirement choreography counted in a created-versus-retired ledger. Shipping on time while the ledger rots is borrowing against the next incident.`,
      },
    ],
    cheat: [
      "Deploy is not release: code dark first, exposure by flag after.",
      "Immutable artifact: test it, promote the same digest, gate by flag.",
      "Species at creation: release, ops, experiment, permission, with expiry.",
      "Stable hash bucketing: same user, same cohort, every session.",
      "Deny beats allow; eligibility narrows before bucketing.",
      "Rings: staff, beta, then 5, 25, 50, 100 with declared guardrails.",
      "Auto-rollback on relative error burn; rehearse the flip quarterly.",
      "Experiments: pre-register primary, power honestly, fixed horizon.",
      "Guard metrics veto wins; null results are published learning.",
      "Kill switches linked from alerts, tested monthly, fallback designed.",
      "Expand, migrate, contract: old and new coexist until evidence retires old.",
      "Rollback of code is easy; contraction is the recorded point of no return.",
      "Hygiene ledger: retirements track creations or debt compounds silently.",
    ],
    recap: `Feature flags and progressive delivery turn releasing from an event into a controlled dial. Code deploys dark as a tested immutable artifact, exposure opens by stable hash bucketing through staff, beta, and percentage rings, and each widening is gated by predeclared error, latency, and business guardrails with automatic rollback on breach. Flags are classified at birth as release, operations, experiment, or permission species, each with an owner and a death criterion, and experiments are run as powered, pre-registered decisions whose guardrails can veto an attractive primary metric.

Kill switches for each critical dependency are linked to runbooks, designed fallbacks included, and exercised before they are needed. Schema and job evolution follow expand, migrate, contract, so every live version survives every rollout stage, and retirement choreography deletes temporary flags at full rollout. The result is a release system whose strongest property is reversibility, exercised routinely enough that the extraordinary day is handled by machinery already trusted.`,
    code: {
      title: "Stable bucketing and flag evaluation in plain JavaScript",
      language: "javascript",
      code: `function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function bucketFor(userId, flagKey) {
  return hashString(userId + ':' + flagKey) % 10000 / 100;
}

function evaluateFlag(flag, user) {
  if (!flag.enabled) return false;
  if (flag.denyUserIds.includes(user.id)) return false;
  if (flag.allowUserIds.includes(user.id)) return true;
  if (flag.requiredPlan && user.plan !== flag.requiredPlan) return false;
  return bucketFor(user.id, flag.key) < flag.rolloutPercent;
}

const checkoutFlag = {
  key: 'checkout-redesign',
  enabled: true,
  rolloutPercent: 25,
  allowUserIds: ['staff-1'],
  denyUserIds: ['blocked-9'],
  requiredPlan: null,
};

const decision = evaluateFlag(checkoutFlag, { id: 'user-42', plan: 'free' });
console.log('user-42 bucket before rollout check:', bucketFor('user-42', 'checkout-redesign'));
console.log('decision:', decision);
`,
      explanation: `A self-contained FNV-1a hash gives stable 0 to 99.99 buckets, deny beats allow, plan eligibility narrows first, and the same user always lands in the same cohort. This snippet is genuinely runnable: it was executed with node and prints its own decision, unlike the browser-bound framework samples elsewhere in this module.`,
    },
    diagram: {
      title: "Flag lifecycle from creation to retirement",
      caption: "Every temporary flag is born with an owner and expiry, promoted through gated rings, and deleted on either outcome.",
      mermaid: `flowchart TD
 C[Create: owner, species, expiry] --> S[Staff ring dark deploy]
 S --> R[Rings with guardrail gates]
 R --> M{Metrics green or breach}
 M -->|green| F[Full rollout]
 M -->|breach| K[Kill switch closed, fix, re-enter rings]
 K --> R
 F --> D[Collapse branch, delete flag]
 K -. on decision .-> D`,
    },
  },
  "web-dev-testing-and-delivery-unit-testing-in-depth-fakes-mocks-and-test-design": {
    intro: `Imagine testing a bicycle wheel removed from the frame: you spin it by hand, load the hub with a known weight, and listen for wobble before anyone risks a rider on the road. A unit test does that inspection work for one small piece of software behaviour, isolated from the rest of the system, giving millisecond feedback that names the failing piece. The trouble starts when inspection becomes theatre: actors pretend every collaborator exists, the production earns applause, and the real door handle still does not turn.

Test doubles are those stand-ins, and choosing the wrong stand-in makes a suite fast, green, and blind. This lesson is unit testing in depth: what a unit is, how fakes, stubs, mocks, and spies differ, where each belongs at a system boundary, how to control time and randomness, and how to write assertions about observable behaviour so that renaming a private helper does not turn a healthy suite red. By the end you will classify stand-ins on sight, replace boundaries truthfully, and design tests from requirements and edge cases.`,
    prereq: `Recall E2E Testing with Playwright for the cost gradient across unit, integration, and end-to-end layers, and Testing JavaScript Applications for the arrange, act, and assert rhythm. HTML Semantics and Accessibility is also relevant when a component test asserts labels and roles. The single idea to carry forward is to place each assertion at the cheapest boundary that can actually prove the requirement. If test isolation, focused assertions, or the difference between observing state and observing interaction calls is unfamiliar, revisit E2E Testing with Playwright and Testing JavaScript Applications before classifying doubles here, because this lesson refines those foundations.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Double taxonomy | Dummy · Stub · Spy · Mock · Fake | Prefer real objects → Fakes → Stubs → Mocks |
| Boundaries | Mock only external I/O boundaries (Stripe, SMTP, clock) | Never mock the module under test |
| Determinism | Inject clocks & random seeds so tests never flake at midnight | Zero wall-clock \`Date.now()\` surprises |`,
    foundations: `A unit is the smallest piece of behaviour a test chooses to exercise through a defined interface, often one function, class, module, or component; the choice is a design decision, not a law of nature. The system under test, abbreviated SUT, is that unit while a test runs. A test double replaces a real dependency so the SUT can be exercised deterministically; meaning anything needed from outside: storage, a payment gateway, clock, randomness, or files.

Five double kinds cover the design space. A dummy satisfies a signature and is never used. A stub returns a canned answer, such as a fixed price lookup, without the test verifying it was asked. A fake is a working simplified implementation, such as an in-memory repository honouring the same save, find, and duplicate rules.

A mock is a configured stand-in whose expectations are verified after the act step, such as requiring exactly one gateway charge call carrying a specific amount; verification means the test fails if the expected interaction did not happen. A spy wraps a real object, delegates to it, and records calls for later inspection. A boundary is where behaviour crosses into slower, less controllable territory: process, network, wall-clock time, randomness, or durable storage.

Assertions come in two families: state assertions observe returned values or persisted effects, while interaction assertions observe calls made to a double. Arrange, act, assert, abbreviated AAA, sequences setup, the single exercise of the SUT, and observation of the result. Assumptions: fast, independent, order-free tests with controlled inputs.

Edge cases: async completion, time zones, leap dates, concurrency, global state, and diverging doubles.`,
    concepts: [
      {
        title: "Place each assertion at the cheapest boundary that can prove the requirement.",
        body: `Mental model: listening to one instrument in rehearsal finds the mistimed note faster than recording the whole orchestra and guessing which chair produced it. Formal rule: prove arithmetic, validation, and transformation rules in unit tests through the public interface of the piece that owns them; prove wiring between pieces with an integration test using real neighbouring components; reserve end-to-end journeys for assembled behaviour a user can observe. Derivation: a unit failure names the owning piece immediately and executes in milliseconds, so a developer can correct course inside one editing cycle, while a browser failure may implicate rendering, routing, network shape, and seeded data at once.

This placement is the test pyramid applied as economics rather than as folder decoration. Trap: treating layers as ideology produces two common failures, brittle unit tests that reimplement every collaborator and therefore test the doubles, or giant end-to-end suites where every logic rule is rediscovered through clicks at minute-scale cost. Cheapest provable boundary is the deciding phrase: cheaper alone is not enough if the boundary cannot observe the requirement at all.`,
      },
      {
        title: "A fake earns trust by implementing behaviour, while a stub earns trust only by answering one prepared question.",
        body: `Mental model: a spare bicycle wheel actually rolls and carries load on a stand, whereas a painted cardboard wheel merely looks round in a photograph. Formal rule: use a fake when the SUT needs working semantics from its dependency, such as saving an order and later finding it, enforcing a unique key, or answering queries over accumulated records; use a stub when the test only needs one canned answer, such as a tax-rate lookup returning a fixed rate for a pricing calculation. Derivation: a fake executes real logic for storage and retrieval, so state assertions after the act step exercise the SUT against behaviour resembling production rules, while a stub contributes no logic beyond its answer and therefore cannot hide a failure in how the SUT stores or retrieves.

The fake must honour the same interface contract, including error cases the SUT depends on, or it becomes a second fiction. Trap: building a fake that silently accepts duplicates the real repository rejects teaches the SUT to depend on lax behaviour, and the divergence surfaces only in production. Keep fakes small, contract-bound, and covered by the same integration test that verifies the real adapter.

\`\`\`widget
{"kind":"testinglab","preset":"doubles"}
\`\`\`

**Try it.** Compare an In-Memory Fake Repository against a Strict Mock during a valid refactor — see why fakes test behavior while strict mocks lock in implementation.`,
      },
      {
        title: "Mocks verify conversations at real boundaries, and private choreography is not a conversation.",
        body: `Mental model: a hotel guest verifies that reception charged the card once for the agreed amount; the guest does not choreograph how the clerk walked to the terminal. Formal rule: mock a boundary the SUT must talk across, such as a payment gateway, email provider, or card network, and assert the interaction that matters: one charge attempt, the amount, and the idempotency key that makes a retry safe. Derivation: production behaviour genuinely depends on that external conversation succeeding or failing exactly once, so interaction verification protects a user-visible contract that a state assertion downstream cannot observe, particularly when the external effect leaves no readable local state.

By contrast, mocking an internal collaborator owned by the same module converts the test into a recording of the current implementation sequence, so any refactoring that preserves behaviour still fails. Trap: configuring a mock to expect seventeen internal log calls or a precise private method order makes the suite an obstacle to improvement. When the conversation under test is internal, assert outputs and persisted state instead, and let a fake carry the collaboration.`,
      },
      {
        title: "Determinism is designed by injecting time, randomness, and identifiers as controllable inputs.",
        body: `Mental model: a laboratory scale is calibrated with known weights before measurements begin, because blaming the sample for a drifting instrument wastes the experiment. Formal rule: pass a clock that returns a chosen instant, a random source seeded for the test, and an identifier generator producing predictable values into the unit, then assert outcomes at those controlled values rather than sampling the environment. Derivation: expiry rules, discount windows, retry schedules, and ordering ties all depend on inputs that production supplies from the environment; controlling them converts a test that passes at noon and fails at midnight into a test that names the exact boundary condition at fault.

Fakes often need the same treatment, because an in-memory repository that stamps records with wall-clock time reintroduces the drift through a side door. Trap: sleeping until a timer fires, stubbing a global date function in one test file while another file runs in parallel, or seeding from a random source and then asserting exact identifiers all manufacture flakiness with production-like disguises. Injection through the unit interface is slower to write once and far cheaper than a decade of intermittent red builds.`,
      },
      {
        title: "Tests that survive refactoring assert observable behaviour through a stable public interface.",
        body: `Mental model: passengers test that a lift arrives at the requested floor and opens safely, without recording the counterweight path inside the shaft. Formal rule: drive the SUT through inputs a real caller could supply, assert returned values, thrown domain errors, visible rendering, or persisted effects, and name each test after the requirement it protects, such as rejects checkout when the cart is empty. Derivation: refactoring by definition changes internal structure while preserving observable behaviour, so assertions attached to behaviour remain green through the improvement, while assertions attached to private helpers, call order, or whole-object snapshots fail for reasons that carry no defect information and train developers to delete tests during genuine changes.

One behaviour per test keeps the name honest when a failure must be read at a glance. Trap: characterisation tests are sometimes necessary before refactoring legacy code, but they must be labelled as recording current behaviour, including questionable behaviour, and retired or converted into requirement tests; unlabelled snapshots of private state turn accidental behaviour into a permanent contract nobody chose.`,
      },
      {
        title: "Good test design partitions inputs into equivalence classes instead of admiring line coverage.",
        body: `Mental model: border officers sample vehicles at meaningful crossings, empty, fully loaded, and over the weight limit, rather than stopping every third car to admire the queue. Formal rule: divide an input domain into equivalence partitions where correct behaviour is expected to be uniform, then test representative values from each partition plus the boundaries between partitions, such as quantity zero, one, maximum allowed, and one above maximum. Derivation: defects cluster where rules change, comparisons flip, and arithmetic overflows or rounds, so boundary representatives carry more defect-finding power per test than repeated mid-range values.

Add error partitions deliberately: negative amounts, missing fields, expired promotions, and duplicate identifiers are requirements with the same status as the happy path. Coverage measures which lines executed, not whether assertions were meaningful; a loop can execute every line while asserting nothing. Trap: writing one test per source line produces volume without discrimination, while testing only valid happy inputs leaves the partitions where users actually break the system wholly unguarded.

> **Common traps.** Testing private helper functions and asserting exact internal call counts — making every healthy refactor break 40 tests and teaching the team to hate testing.

**Quick self-check.** What is the difference between a *Fake* and a *Mock*, and why do Fakes usually produce more resilient test suites?`,
      },
    ],
    worked: [
      {
        title: "Worked example: replace a database with an in-memory fake for order placement.",
        body: `Requirement: placing an order twice with the same customer-supplied idempotency key must return the existing order instead of creating a duplicate. Arrange: construct the order service with an in-memory fake repository implementing save(order) and findByIdempotencyKey(key) over a map, plus a fixed clock and a predictable identifier generator. The fake enforces the same rule as the real adapter contract: a second save under an existing key returns the stored record and does not add a row.

Act: call placeOrder twice with identical payload and key. Assert state, not internal calls: the returned identifiers match, the fake contains exactly one order for that key, and the status is the confirmed state from the first call. Why a fake rather than a stub: the SUT needs accumulated behaviour across two calls, which a single canned answer cannot represent.

Verification step: run the same contract checks against the real database adapter in an integration test, so fake and adapter cannot drift apart silently. Miniature shape: const store = new Map(); const fakeRepo = { save(order) { if (!store.has(order.key)) store.set(order.key, order); return store.get(order.key); }, count() { return store.size; } };`,
      },
      {
        title: "Worked example: mock the payment boundary and leave pricing alone.",
        body: `Requirement: checkout charges the gateway exactly once per attempted payment, retries reuse the same idempotency key, and a declined card produces a payment-failed state without a second charge. Arrange: pricing is a pure function, so test it directly with fixed inputs and expected totals, no doubles involved. For the checkout service, inject a gateway stub configured per test: success returns a charge identifier, decline returns a typed refusal, timeout raises a typed network error mapped by the service to retry-later state.

Act: submit one checkout per scenario. Assert at the boundary: the mock recorded exactly one charge call with the expected amount in minor currency units and a stable idempotency key derived from the order identifier; on decline, the order state assertion reads payment-failed and no confirmation email step was invoked, verified at the mail boundary because that effect is external. Why the wrong approach fails: mocking the internal pricing calculator would let checkout pass against invented totals while the real calculator drifted, and asserting private call sequences inside checkout would break when logging is added.

Miniature assertion shape: expect(gateway.calls).toHaveLength(1); expect(gateway.calls[0].idempotencyKey).toBe(order.id);`,
      },
      {
        title: "Worked example: partition a discount rule into boundaries that survive refactoring.",
        body: `Rule under test: a promotion grants 10 percent off orders whose subtotal is at least 10000 minor units, grants no discount below that threshold, expires at a fixed instant supplied by the injected clock, and rejects negative subtotals with a domain error. Partition the domain before writing tests. Below threshold: subtotal 9999 yields discount 0.

Boundary: subtotal 10000 yields discount 1000 by the stated arithmetic, and 10001 also belongs to the at-or-above partition with its own rounding expectation stated in the requirement. Expiry boundary: clock one second before expiry applies the discount; clock at expiry follows the rule as written, stated explicitly in the test name because off-by-one wording matters. Invalid partition: subtotal negative raises the domain error rather than returning a negative discount.

Each test drives the public calculateDiscount function and asserts returned amount or error type; none inspects helper names. Refactor the internals freely afterward: as long as returned amounts and errors hold, the suite stays green, which is the desired evidence that behaviour, not choreography, was preserved.`,
      },
    ],
    exam: [
      {
        question: "Practice: the suite goes red after every rename of a private helper, while users see no change. Diagnose and repair the design.",
        answer: `Practice answer: the tests assert internal choreography, most often by mocking collaborators owned by the same module or by checking private state. Refactoring preserves behaviour while changing those internals, so red carries no defect information. Repair by driving the public interface, asserting returned values, domain errors, and persisted effects, and reserving mocks for genuine external boundaries such as payment or weather providers.

Keep a clearly labelled characterisation test only where legacy behaviour must be recorded before a refactor. Deleting the tests would remove protection; moving assertions to observable behaviour keeps protection without freezing structure.`,
      },
      {
        question: "Practice: a promotion test passes all day and fails after midnight. Name the uncontrolled input and the durable fix.",
        answer: `Practice answer: wall-clock time is uncontrolled, so expiry flips between arrangements depending on when the suite runs. Inject a clock into the unit and fake, fix the arranged instant on each side of the expiry boundary, and assert both outcomes. Sleeping, loosening the assertion to accept either result, or retrying the test hides the boundary defect and converts a deterministic signal into schedule-dependent noise. Random identifiers and seeded randomness need the same treatment whenever they influence branches.`,
      },
      {
        question: "Practice: checkout tests are green, yet production shows duplicate charges after client retries. Which double misuse likely hid the defect?",
        answer: `Practice answer: the gateway double probably accepted any arguments and the test asserted only final order state, so a missing or unstable idempotency key was never observed; alternatively a stub returned success for every call, teaching the code that retries carry no cost. Repair at the boundary: configure the mock to require exactly one logical charge per attempt, assert amount and the stable idempotency key derived from the order, and cover timeout-then-retry with the same key. Asserting only that an order exists cannot distinguish one charge from three, which is why interaction assertion at this boundary is the correct tool.`,
      },
    ],
    cheat: [
      "Unit equals smallest behaviour through a chosen public interface.",
      "Dummy passes unused; stub answers canned; fake implements simplified behaviour.",
      "Mock verifies expected calls; spy wraps the real object and records.",
      "State assertions observe outputs; interaction assertions observe boundary calls.",
      "Mock payment, mail, network; fake repositories, clocks, and id generators.",
      "Never mock private choreography owned by the same module.",
      "Inject clock, randomness, and identifiers; never sleep in a unit test.",
      "One requirement per test, named after the behaviour it protects.",
      "Partition inputs, test boundaries and error cases, not line coverage.",
      "Verify fake against real adapter with a shared contract integration test.",
    ],
    recap: `Unit testing in depth is boundary economics applied to stand-ins: each requirement is proved at the cheapest boundary that can observe it, fakes implement simplified behaviour, stubs supply single canned answers, mocks verify conversations with external providers, and spies record real objects. Determinism comes from injecting clocks, randomness, and identifier sources, and refactor survival comes from asserting observable behaviour through stable public interfaces. Designed this way, suites fail beside defects, stay green through restructuring, and leave integration and end-to-end layers to prove wiring and assembled journeys.`,
    code: {
      title: "In-memory fake repository with the same duplicate rule as the contract",
      language: "javascript",
      code: `function createFakeOrderRepo() {
  const byKey = new Map();
  return {
    save(order) {
      if (!byKey.has(order.idempotencyKey)) {
        byKey.set(order.idempotencyKey, order);
      }
      return byKey.get(order.idempotencyKey);
    },
    findByIdempotencyKey(key) {
      return byKey.get(key) || null;
    },
    count() {
      return byKey.size;
    }
  };
}

const repo = createFakeOrderRepo();
const first = repo.save({ id: "order-1", idempotencyKey: "key-9" });
const second = repo.save({ id: "order-2", idempotencyKey: "key-9" });
console.log(first.id, second.id, repo.count());`,
      explanation: `The fake implements behaviour rather than returning one canned answer: saving twice under one key stores the first order, which is the rule the service test relies on. A shared contract test runs the same expectations against the real database adapter so the fake cannot drift unnoticed.`,
    },
    diagram: {
      title: "Choosing a double by the question the test asks",
      caption: "Behaviour needed means fake, one answer means stub, call proof means mock.",
      mermaid: `flowchart TD
 S[System under test] --> D{What does the test need}
 D -->|working semantics| F[Fake: simplified implementation]
 D -->|single canned answer| ST[Stub: prepared return]
 D -->|proof of a boundary call| M[Mock: verified interaction]
 D -->|observe real object| SP[Spy: delegates and records]`,
    },
  },
  "web-dev-testing-and-delivery-debugging-like-a-professional-reproduce-isolate-bisect": {
    intro: `Imagine a clinic patient reporting pain somewhere in the abdomen: a careful clinician does not operate on first mention. They reproduce the symptom, narrow the abnormal system, order the test that splits remaining possibilities, and only then treat. Software debugging fails in the same order when a developer reads a suspicious line, changes it on instinct, and discovers a new symptom wearing the old costume.

The professional alternative is a repeatable method with three movements. Reproduce turns a report into a deterministic, on-demand procedure. Isolate shrinks it and questions each layer until the first disagreement with expectation is named. Bisect searches ordered history, testing midpoint commits between known-good and known-bad endpoints until the introducing change is cornered.

This lesson teaches that method end to end: writing a failure predicate a script can evaluate, minimising inputs without changing the symptom, reading stack traces as evidence rather than blame, forming falsifiable hypotheses at layer boundaries, and closing the loop by converting the reproducer into a regression test. By the end you will shrink any vague report until the fix is obvious or mechanically located.`,
    prereq: `Recall E2E Testing with Playwright for traces, retrying evidence, and treating flakes as defects with causes, and Testing JavaScript Applications for arranging a known world before acting. Errors in JavaScript: Types, Throwing and Recovery Patterns helps when reading thrown failures. The single idea to carry forward is that an assertion must observe the failing condition reliably before anyone edits code. If arranging deterministic state, capturing a trace, or distinguishing a thrown error from a wrong result is unfamiliar, revisit those chapters first, because reproduce, isolate, and bisect all consume a trustworthy failure predicate.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Scientific loop | Reproduce → Form hypothesis → Predict → Test → Narrow | Never change 4 things at once |
| Minimal repro | Strip away unrelated code until only the bug remains | Half the time the bug reveals itself here |
| git bisect | Binary search commit history in $\\lceil \\log_2 N \\rceil$ steps | Automate with \`git bisect run\` |`,
    foundations: `A fault is the underlying cause in code, data, or configuration, such as a wrong comparison; a failure is the observable wrong behaviour, such as a total that is too high; a symptom is the user report, such as the checkout charged the wrong amount, which may be several layers away from the fault. A reproducer states inputs, environment, and steps, ending in a failure predicate P, true when the failure is present and false when correct. Deterministic means repeated runs under stated conditions agree, apart from controlled randomness.

Minimal means elements were removed one at a time, retesting P each time, until removing any survivor falsifies P or changes the failure signature. A stack trace lists frames from the innermost call outward; each frame names a function, file, and line, and the ordered list is the call path that delivered control to the point of failure. A hypothesis is a falsifiable claim about one layer, stated so an observation could prove it wrong, such as the discount function receives a negative quantity from the cart parser.

Bisect searches an ordered commit range between a known good commit, where P is false, and a known bad commit, where P is true; let n be the number of candidate commits in the range, then a correct midpoint test halves the range each step, requiring about the base-two logarithm of n tests, written log2 of n, because each answer removes half the candidates. Assumptions: P is reliable, the regression persists forward from one introduction point, and tested commits build. Edge cases: flaky predicates, multiple faults, masked faults, environment-only failures, and unbuildable commits.`,
    concepts: [
      {
        title: "A defect that cannot be reproduced on demand is a report to investigate, not yet a diagnosis.",
        body: `Mental model: a clinician who cannot trigger the reported pain under any examination manoeuvre records the claim, gathers history, and orders observation rather than prescribing surgery. Formal rule: convert the report into a predicate by fixing data, seed values, clock behaviour, feature flags, versions, and steps, then run the procedure repeatedly until P is stable; a single dramatic occurrence is an anecdote, while ten identical outcomes are an instrument. Derivation: every later technique spends the predicate as currency, since minimisation deletes elements only while P holds, isolation logs only boundaries along a failing path, and bisect trusts each midpoint answer completely.

An unreliable predicate therefore corrupts all three movements at once. Trap: reading code near the reported screen and editing the first suspicious line feels like progress because source text is available immediately, but without P there is no way to know whether the edit changed the failure, masked it temporarily, or merely coincided with traffic calming down. Capture versions and inputs first; the code reading becomes far more productive once a failing run can be repeated.`,
      },
      {
        title: "Minimisation deletes everything the failure does not need until the fault has nowhere to hide.",
        body: `Mental model: a detective removes furniture from a room one piece at a time, checking after each removal whether the hidden compartment is still the mystery, until only the essential object remains. Formal rule: start from the full failing input or journey, try removing each element, user record, request field, and setup step in turn, keep a removal only while P remains true with the same failure signature, and stop when every remaining element is load-bearing. Derivation: the surviving elements are the fault's actual requirements, so a forty-item cart that still fails with two items and a specific promotion tells the investigator the interaction involves quantity handling and promotion rules, not shipping weights or payment tokens.

This greedy procedure needs a stated failure signature, such as the exact wrong total, because a different failure appearing after the original is fixed would otherwise be mistaken for successful minimisation. Trap: shrinking by intuition, deleting the pieces that look irrelevant without retesting, changes the input into a case that passes for unrelated reasons and sends the hunt into healthy territory.

\`\`\`widget
{"kind":"testinglab","preset":"bisect"}
\`\`\`

**Try it.** Step through the interactive \`git bisect\` binary search over 16 commits to isolate the exact breaking commit \`C11\` in just 4 tests!`,
      },
      {
        title: "Isolation asks each layer one falsifiable question until reality first disagrees with expectation.",
        body: `Mental model: tracing a parcel through depots asks at which checkpoint the recorded location stopped matching the physical parcel, rather than searching the whole road network. Formal rule: place observations at boundaries between layers, state the expected value crossing each boundary, run the failing predicate, and advance to the first boundary where actual behaviour diverges; the fault lies in the layer immediately upstream of that divergence. Derivation: each boundary observation answers a yes-or-no question grounded in the reproducer, halving the remaining search space in the same spirit as bisect, and every answer either eliminates a layer or incriminates its producer.

Forming the hypothesis before observing matters, because a claim such as the parser hands a negative quantity downstream can be disproved by one logged value, whereas logging everything without a claim produces volume nobody reads. Traps include printing entire objects at random points, changing several behaviours with a debugger session, and reading a stack trace as blame assigned to the innermost frame. The innermost frame is where the failure became visible; the violated expectation usually belongs to a caller that supplied bad input or skipped a guard.`,
      },
      {
        title: "Bisect converts an ordered history into a logarithmic search with a trusted predicate.",
        body: `Mental model: looking up a word in a dictionary by opening near the middle letter works because the ordering is trusted; bisect trusts commit order the same way. Formal rule: mark a known good commit where P is false and a known bad commit where P is true, test the midpoint commit with the identical automated predicate, move the corresponding endpoint to that commit, and repeat until the range collapses to the first bad commit. Derivation: a range of 128 candidate commits needs about 7 tests because each result halves the interval, since 128 becomes 64, then 32, then 16, then 8, then 4, then 2, then 1 under repeated halving.

Automation matters because the script exit status encodes P, removing human judgement drift between runs. Trap: marking a commit good without running P, testing a tree that does not build at some midpoints, or searching across two independent faults violates the assumptions and manufactures a confident wrong answer. When results contradict monotonicity, the predicate or the single-regression assumption is defective, and the investigation returns to reproduction repair instead of blaming the tool.`,
      },
      {
        title: "A fix is proved when the reproducer turns red on the old code and green on the new code.",
        body: `Mental model: a vaccine trial counts success when the challenged group stops developing the condition, not when the clinician feels the injection went smoothly. Formal rule: save the minimal reproducer as an automated regression test before applying the fix, confirm it fails against the faulty code, apply the smallest change that addresses the isolated fault, and confirm the same test passes while neighbouring behaviour tests remain green. Derivation: the paired red-then-green run proves the test actually observes the fault and that the change altered the outcome, closing the two most common false endings: a test that passed all along and therefore proved nothing, and a fix that silenced one observation while the underlying fault survived downstream.

Neighbouring partitions, such as the promotion boundary on the other side of the corrected comparison, guard against overcorrection. Trap: catching or suppressing the error at the point of visibility often turns red into a quieter wrong result downstream, and closing the ticket on a single manual rerun leaves the next refactor free to reintroduce the fault without any alarm.

> **Common traps.** Shotgun debugging — editing three files at once and restarting until the symptom disappears, leaving the true root cause hidden and adding two new bugs.

**Quick self-check.** If a bug appeared somewhere in the last 1,000 commits, how many steps does \`git bisect\` need at most to pinpoint the exact commit?`,
      },
    ],
    worked: [
      {
        title: "Worked example: shrink a wrong-total report into a two-item reproducer.",
        body: `Report: a customer says a large promotional order totalled higher than the receipt promised. Step 1, reproduce: capture the exact cart, promotion code, account tier, and price-list version from support evidence; replay them in a local harness and record the predicate as the computed total differing from the expected total computed by hand from the price list. Run it five times with identical inputs to confirm stability.

Step 2, minimise: remove items one at a time while retesting P, then remove shipping selections, payment tokens replaced by a test double, and account fields not affecting pricing. The cart collapses to two items sharing one promotion and a quantity of three on the second line, with the failure signature preserved as a total higher by exactly one discounted unit price. Step 3, isolate: boundary observations show the parser delivering correct quantities, the price lookup correct per line, and the discount function returning a discount computed for quantity two instead of three.

The fault is now named inside one function with a two-line input, and a unit test can be written before any code changes.`,
      },
      {
        title: "Worked example: isolate a layer disagreement with boundary observations.",
        body: `Symptom at the interface: checkout confirmation shows an empty delivery date although payment succeeded. Hypothesis, stated to be falsifiable: the order service persists a dispatch date, but the confirmation renderer receives a payload missing that field. Step 1: run the minimal reproducer, which creates one order through the test harness and reads the confirmation payload.

Step 2: observe boundaries in order: the payment callback records success; the order write path logs the persisted record loaded back from storage, showing dispatch date present; the event published to the confirmation consumer is logged at emission and lacks the field. The first disagreement is therefore between the persisted record and the emitted event, incriminating the mapping code that builds the event, not the renderer and not payment. Step 3: read the stack trace from the mapping failure path, following frames outward to the caller that supplied an older payload schema version during the rollout.

Each observation either eliminated a layer or moved the search upstream, and no code was changed until the disagreement point was observed twice on the same predicate.`,
      },
      {
        title: "Worked example: bisect a regression across a long release history.",
        body: `Situation: the minimal reproducer fails on the current main branch and passes on the release tag from the previous quarter, with 120 candidate commits between them in this scenario. Step 1: script the predicate so the harness exits with status zero when P is false and nonzero when P is true; verify the script at both endpoints. Step 2: mark the old tag good and current main bad, then test the midpoint commit; suppose it is bad, so the bad endpoint moves to the midpoint and roughly 60 candidates remain.

Step 3: continue halving, about seven scripted tests in total for a range of this size, recording each endpoint move so the search can be audited. Step 4: the first bad commit is a pricing refactor that changed a comparison from at-or-above threshold to above threshold, altering behaviour only at the exact boundary value, which the minimised reproducer already isolates. Step 5: add the boundary case as a regression test, fix the comparison, and rerun the reproducer plus neighbouring threshold tests.

If a midpoint commit cannot build, the tooling marks it skipped and the range narrows around buildable commits, which the audit record must state explicitly.`,
      },
    ],
    exam: [
      {
        question: "Practice: a defect occurs only in production Fridays, never in local runs. What does professional debugging do before touching production code?",
        answer: `Practice answer: treat the missing ingredient as the defect to find. Compare environments, data volume, clock and calendar state, feature flags, dependency versions, concurrency, and traffic shape between Friday production and local runs, capturing trace identifiers and inputs from one failing production request. Then recreate the difference locally by replaying that request against production-like data or by controlling the suspect variable behind a flag. Editing the nearest suspicious line fails because the local predicate is false, so no local evidence can confirm or refute the change, and Friday recurrence becomes the only test environment, which is the slowest laboratory available.`,
      },
      {
        question: "Practice: bisect gives contradictory answers at the same commit on repeated runs. What is broken, and what is the repair order?",
        answer: `Practice answer: the failure predicate is unreliable, or the single-regression monotonic assumption is false. Repair reproduction first by fixing seeds, clock, data isolation, and ordering until repeated runs at one commit agree, then rerun bisect from verified endpoints. If agreement holds per commit yet results remain non-monotonic, suspect two faults producing one symptom and bisect against a signature that distinguishes them. Forcing the search to continue converts noise into a confident wrong commit, after which the team reverts healthy work and the original regression survives.`,
      },
      {
        question: "Practice: the stack trace top frame is inside a shared library, and a teammate proposes patching that line to guard against null. Why is that usually the wrong fix?",
        answer: `Practice answer: the top frame shows where the failure became visible, not where the violated expectation originated. Read outward through callers to find who supplied null against the contract or skipped the guard the API documents, then fix that caller or the contract owner, with the minimal reproducer as a regression test. Guarding inside the library may be correct if its contract promises tolerance, which is a design decision to state explicitly. Patching visibility points without tracing expectation ownership commonly converts a loud failure into silent wrong data downstream.`,
      },
    ],
    cheat: [
      "Fault causes, failure observes, symptom reports; keep the three separate.",
      "Predicate P must be stable on repeat runs before minimising or bisecting.",
      "Minimise greedily: remove an element only while same signature holds.",
      "Isolate at boundaries; first disagreement incriminates the upstream layer.",
      "State hypotheses so one observation can disprove them.",
      "Stack top shows visibility; walk outward to expectation ownership.",
      "Bisect needs verified good and bad endpoints plus scripted predicate.",
      "Range 128 needs about 7 midpoint tests; each answer halves candidates.",
      "Contradiction means repair predicate or split signatures, never force search.",
      "Close only on red-to-green reproducer plus neighbouring partition tests.",
    ],
    recap: `Professional debugging is evidence management in three movements: reproduce converts a symptom report into a stable predicate, isolate shrinks the input to load-bearing elements and finds the first expectation disagreement, and bisect spends that same predicate across ordered history to corner the introducing commit in logarithmic tests. Stack traces are read outward to ownership, hypotheses must be refutable, and contradictions send the investigator back to predicate repair. The fix closes when the minimal reproducer, preserved as a regression test, turns red on faulty code and green on corrected code.`,
    code: {
      title: "Manual bisect sequence with a scripted predicate",
      language: "bash",
      code: `git bisect start bad-main good-release-tag
git bisect run ./check-total.sh
git bisect log`,
      explanation: `The check script encodes the failure predicate as its exit status: zero when behaviour is correct, nonzero when the failure is present. Git then moves through midpoint commits automatically, and the log records every endpoint decision for audit. Verify the script independently at both starting commits before trusting the run.`,
    },
    diagram: {
      title: "Reproduce, isolate, bisect, then prove the fix",
      caption: "Each movement consumes the predicate produced by the previous one.",
      mermaid: `flowchart TD
 R[Symptom report] --> P[Stable predicate P]
 P --> M[Minimise input]
 M --> I[Isolate layer boundary]
 I --> B{Bisect history if regression}
 B --> F[Smallest causal fix]
 F --> T[Red to green regression test]`,
    },
  },
  "web-dev-testing-and-delivery-github-actions-for-web-apps-ci-pipelines-that-gate-merges": {
    intro: `Imagine an airport where every departing flight is assembled on a different runway, by whoever happens to be nearby, with fuel loaded by eye. Departures would still occur, yet nobody could explain a failure afterward, because no two flights were built the same way and no inspector stamped the result. A relaxed habit repeats that arrangement: laptop checks, remembered commands, local state, and faith-based merges until breakage is noticed.

GitHub Actions replaces the improvised runway with a documented conveyor: when a pull request opens, named jobs execute on fresh hosted machines, each step runs the same commands for every contributor, results attach to the pull request, and branch rules refuse the merge until required checks pass. This lesson builds that system end to end for web applications. You will design triggers and concurrency, parallel jobs, content-keyed caching, selective matrices, single-artifact promotion, and deployment locked behind approvals, narrow permissions, and short-lived identity.

By the end, green on a pull request will mean the same evidence for every author, and red will block the merge by construction rather than by vigilance.`,
    prereq: `Recall CI CD and Release Engineering from Production Engineering for build-once promotion, health-gated deploys, pinned actions, and short-lived OIDC identity, plus Docker and Containers for the artifact a pipeline eventually ships. Feature Flags and Progressive Delivery in this module adds the release-versus-deploy distinction. The single idea to carry forward is that a pipeline produces evidence about one immutable artifact, never a fresh improvisation per environment. If digests, required status checks, or expand-and-contract migration ordering are unfamiliar, return to CI CD and Release Engineering first, because workflow syntax is secondary to the promotion contract it enforces.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Fast parallel jobs | Run typecheck, lint, unit tests, and build concurrently | Target < 5 min PR feedback |
| Concurrency cancel | Cancel stale runs on force-push with \`concurrency\` group | Saves CI minutes & queue wait |
| Security | Pin third-party actions by commit SHA + least-privilege \`permissions\` | Never echo secrets in logs |`,
    foundations: `GitHub Actions is a continuous integration and delivery service attached to a GitHub repository. A workflow is a YAML file under the workflows directory; YAML is indentation-based data notation. The trigger block named on declares qualifying events, such as a pull request or push to main.

A job is named work on a runner, an ephemeral fresh machine; jobs run in parallel unless needs names prerequisites. A step is sequential inside a job: a run command, or a uses action such as checkout. Runs-on names the runner image. A matrix expands variable values, such as operating system or Node version, into one instance per combination; instances equal the product of value counts.

A cache key includes a lockfile hash, computed by a hashFiles expression; restore-keys permits a near-match fallback. An artifact is a bundle uploaded by one job and downloaded by another. An environment is a deployment target gated by protection rules such as required reviewers.

Permissions cap each job token scope, such as contents read; id-token write enables OpenID Connect (OIDC), exchanging a short-lived assertion for scoped cloud credentials. A concurrency group serialises runs sharing its name, preventing production races. Assumptions: fresh workspaces, no secrets for fork pull requests, and check names derived from job identifiers.

Edge cases: cache poisoning through broadly restored caches, cancelled runs leaving partial deployments, path filters skipping shared-code changes, and required checks whose names drift after a workflow rename.`,
    concepts: [
      {
        title: "A required status check converts workflow results from advice into a merge gate.",
        body: `Mental model: a level crossing barrier converts a warning sign into a physical refusal; drivers may dislike the delay, yet nobody negotiates with the train schedule. Formal rule: branch protection on the main branch requires the exact status check names produced by designated jobs, forbids bypass by administrators where policy demands it, and requires branches to be up to date so evidence applies to the merge result. Derivation: pull request comments inform, but only a required check coupled to the branch rule can refuse the merge action itself, which is why identical green badges on an unprotected branch still lose to one hurried click.

Stability of job naming is part of the contract, because protection matches checks by name and a renamed job silently becomes an unrequired extra while the gate waits for a check that no longer exists. Trap: requiring the workflow name rather than the specific job check, or allowing direct pushes by maintainers for convenience, recreates the honour system inside a system that appeared enforced. Name the gate after the evidence, protect the branch, and test the refusal path with a deliberately failing change in a scratch pull request.`,
      },
      {
        title: "Cache immutable inputs by content hash, and let near matches serve only as a fallback.",
        body: `Mental model: a bakery caches branded flour deliveries by supplier lot sticker, not by the shelf the last bag occupied, because the shelf can hold anything after a busy morning. Formal rule: key the dependency cache with a hash of the lockfile, so any manifest change produces a new key and a full restore from the network, while restore-keys with the cache prefix may reuse an older archive only as a starting point for the package manager to reconcile. Derivation: lockfile content is exactly the input that determines installed versions, so content addressing makes hits truthful by construction; time-based or branch-based keys eventually pair stale modules with current source, yielding tests that pass against dependencies nobody will ship.

Cache the package manager store rather than the installed folder where tooling guidance supports it, because store layouts survive cross-platform restores more honestly. Trap: restoring dependencies from a cache written by an untrusted pull request fork, or including secrets and build outputs in a broadly keyed cache, converts a speed feature into a supply-chain channel; scope caches to the segments the key describes and purge on suspicion.

\`\`\`widget
{"kind":"deploypipeline","preset":"docker"}
\`\`\`

**Try it.** Combine dependency caching (\`npm ci\` + build cache) with parallel CI jobs so merge gates run fast enough that developers never bypass them.`,
      },
      {
        title: "Matrix expansion multiplies evidence only where behaviour genuinely varies.",
        body: `Mental model: crash testing one car design across vehicle sizes proves little, while testing across barrier types proves the structure under different forces. Formal rule: expand a matrix over dimensions that change execution semantics, such as Node major versions the project promises to support, operating systems with path or line-ending differences, or browser engines for component and end-to-end suites; set fail-fast to false when every combination should report evidence independently. Derivation: total instances multiply across dimensions, so three operating systems times three Node versions produce nine parallel jobs whose cost and queue pressure are real, and each added dimension must therefore defend its defect-finding value.

Mature pipelines run the broad matrix on a schedule or on main, and a lean representative matrix on every pull request, keeping merge feedback fast without surrendering nightly breadth. Trap: matrix jobs that run identical code on near-identical environments manufacture reassuring volume, while a matrix missing the one platform where paths differ by separator character hides precisely the defects expansion was purchased to find.`,
      },
      {
        title: "Deployment jobs earn separate privileges, separate approval, and protection from racing themselves.",
        body: `Mental model: the runway lights and tower clearance belong to a controller role, not to every vehicle that entered the airport road. Formal rule: the pull request workflow receives read-only repository permission and no deployment secrets; a distinct deploy job on protected main references a production environment requiring approval, carries the minimal permissions its actions need, obtains cloud credentials through OIDC role assumption rather than stored keys, and sits in a concurrency group per environment with cancellation disabled for production. Derivation: separation means a malicious or careless pull request cannot reach signing keys or cloud roles because the job holding them never starts for that event, and the concurrency group serialises production changes so an older run cannot finish after a newer one and overwrite it by arrival order.

Environment approval adds a human pause ordered by policy rather than by hope. Trap: granting write permissions at workflow level for one casual comment step exposes every job in that workflow, and enabling automatic cancellation for a production deploy can strand a half-applied migration. Scope permissions per job, scope identity per environment, and serialise what must not overlap.`,
      },
      {
        title: "Parallel jobs and one promoted artifact shorten feedback without shortening the evidence.",
        body: `Mental model: four inspectors working different stations in parallel finish a train inspection sooner than one inspector walking the full length, provided each station reports to the same manifest. Formal rule: run lint, type checking, unit tests, and the production build as independent jobs after checkout and install, upload the built bundle or container image reference as an artifact with the commit identifier, and let the deploy job download that exact artifact instead of rebuilding. Derivation: parallel execution replaces the sum of stage durations with roughly the longest stage plus queue and setup overhead, while artifact promotion guarantees the bits tested on the pull request are the bits deployed, eliminating rebuild drift between environments.

Honest speed also requires timeouts per job, path filters that include shared configuration changes, and sharding only after tests are isolated. Trap: speeding the pipeline by deleting type checks from the pull request gate, skipping tests for documentation-labelled changes that touch shared fixtures, or rebuilding inside the deploy job reintroduces the improvisation the conveyor exists to remove. Measure step durations from real runs, optimise the longest pole, and keep the gate intact.

> **Common traps.** Running \`pull_request_target\` with checkout of untrusted fork code — giving external PRs access to repository write tokens and production secrets.

**Quick self-check.** Why should \`npm ci\`, \`tsc\`, \`lint\`, and \`test\` run as parallel jobs with cached \`~/.npm\` rather than one slow serial script?`,
      },
    ],
    worked: [
      {
        title: "Worked example: build a pull request gate with parallel evidence jobs.",
        body: `Goal: every pull request that touches the web application receives lint, type, unit, and build evidence, and main refuses merges when any required job fails. Step 1: declare triggers for pull requests targeting main and pushes to main, with a concurrency group per pull request so superseded runs cancel while the newest run continues. Step 2: define four jobs, each checking out pinned action versions, setting up Node with lockfile-keyed dependency caching, installing from the lockfile, and executing one command family; no job declares needs on another, so all four run in parallel.

Step 3: the build job uploads the production bundle as an artifact named with the commit identifier, and test reports upload on failure for inspection. Step 4: protect main by requiring the four job check names exactly, requiring branches to be up to date, and verifying the refusal behaviour with a scratch pull request whose lint is deliberately broken. Step 5: record median durations per job from real runs; when the suite shard or cache investment is proposed, the longest job, not opinion, decides where the minute comes from.

The meaning of green is now stable across authors because every run starts from a fresh runner and the same lockfile.`,
      },
      {
        title: "Worked example: fix a slow pipeline with content-keyed cache and artifact promotion.",
        body: `Situation: scenario timings show install consuming most of the build job and the deploy job rebuilding the application after tests pass. Step 1: measure before changing anything by reading step durations across several runs, separating queue time from execution time so runner scarcity is not mistaken for command cost. Step 2: cache the package manager store under a key combining operating system, Node major version, and a hash of the lockfile; a lockfile change naturally misses and reinstalls, which is the desired honesty, while a source-only change hits and reconciles quickly.

Step 3: keep the build job as the single producer, upload the bundle once, and change the deploy job to download that artifact, verify its recorded commit identifier matches the triggering commit, and promote it unchanged. Step 4: re-measure the same percentiles of run duration and confirm failure behaviour still blocks merges by breaking a type in a scratch branch. Why the tempting alternatives fail: a date-keyed cache reuses arbitrary stale modules, a branch-keyed cache pairs branches with foreign dependency sets, and a deploy-time rebuild can produce different bytes from the tested bundle under any toolchain drift between jobs.`,
      },
      {
        title: "Worked example: stop fork pull requests and racing deploys from reaching production credentials.",
        body: `Threats under design: a pull request from a fork attempts to print cloud credentials, and two pushes to main race so the older pipeline finishes last. Step 1: the pull request workflow declares read-only contents permission at workflow level, receives no deployment secrets, and never references the production environment, so there is no credential in scope to exfiltrate. Step 2: the deploy job lives in a workflow triggered by pushes to main, targets the production environment whose protection rules require a named reviewer group, requests id-token write permission only for that job, and exchanges its OIDC assertion for a cloud role scoped to one application and bucket prefix.

Step 3: a concurrency group named for production deployment with cancel-in-progress disabled serialises runs; a second push waits rather than cancelling a migration mid-flight, and the queued newer artifact deploys after the earlier completes. Step 4: verify by opening a fork pull request in a test repository and confirming secrets are absent and the deploy job does not start, then simulate rapid pushes on a staging environment with the same shape. Permission granted broadly for convenience would defeat each layer independently, which is why scoping is per job rather than per pipeline.`,
      },
    ],
    exam: [
      {
        question: "Practice: required checks were configured last quarter, yet a broken change merged yesterday with all badges green. List the likely gate defects to inspect.",
        answer: `Practice answer: inspect whether protection matches the exact job check names after any workflow rename, whether administrators can bypass protection, whether branches must be up to date before merging, and whether direct pushes to main remain allowed for anyone. A renamed job produces a check nobody requires, an unrequired stale run can display green from an older commit, and bypass permission converts the gate into advice for exactly the person in a hurry. Repair by owning check names as a contract, removing bypass, requiring up-to-date branches, and proving refusal with a scratch pull request. Re-running the workflow without fixing protection only decorates the same hole.`,
      },
      {
        question: "Practice: builds became fast after a branch-keyed dependency cache was added, but dependency bugs now appear only in clean environments. Explain the mechanism and the fix.",
        answer: `Practice answer: the cache key ignored lockfile content, so the pipeline restored modules installed for a different manifest and tested against versions that will not ship; clean environments expose the mismatch. Fix by keying on a hash of the lockfile with operating system and runtime version, treating restore-key prefixes as reconciliation fallbacks rather than truth, and invalidating suspicion by purging caches written by untrusted contexts. Deleting the cache daily hides the symptom while surrendering the speed; content addressing keeps both honesty and speed.`,
      },
      {
        question: "Practice: two merges land minutes apart and production ends up running the older release. Which controls were missing?",
        answer: `Practice answer: concurrency control per environment and artifact identity tied to the triggering commit were missing, allowing an older slower pipeline to deploy after a newer one. Repair with a serialising concurrency group for production with cancellation disabled where migrations are in flight, promotion of the exact artifact built for that commit, and a post-deploy assertion that the running version identifier equals the expected release. Relying on job start order or timestamps fails because duration varies per run; identity and serialisation are the mechanisms that prevent arrival order from deciding production state.`,
      },
    ],
    cheat: [
      "Workflow equals YAML under the workflows directory; event plus on declares trigger.",
      "Job equals fresh runner; needs orders jobs; steps run sequentially inside.",
      "Required exact check names plus protection turn evidence into a merge gate.",
      "Permissions per job, minimal scopes; deploy job alone may request id-token write.",
      "Cache key includes lockfile hash; restore prefix is fallback, never truth.",
      "Matrix instances equal the product of dimension value counts.",
      "Fail-fast false when every combination must report independently.",
      "Build once, upload artifact by commit id, deploy job downloads same bytes.",
      "Fork pull requests receive no secrets and never reference production environment.",
      "Concurrency group per environment serialises deploys; never cancel production mid-flight.",
    ],
    recap: `GitHub Actions turns ad hoc local checks into repository evidence: workflows trigger on declared events, jobs run on fresh runners in parallel unless needs imposes order, and branch protection converts named required checks into a refusal to merge. Content-keyed caches restore dependencies truthfully, matrices expand only across dimensions where behaviour varies, and one uploaded artifact preserves tested bytes from verification to deployment. Deployment stays separate: environment approval, per-job minimal permissions, short-lived OIDC identity, and concurrency groups stopping older runs landing last.`,
    code: {
      title: "Pull request evidence jobs with a build artifact",
      language: "yaml",
      code: `name: web-ci
on:
  pull_request:
    branches:
      - main
permissions:
  contents: read
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: npm
      - run: npm ci
      - run: npm run lint
  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: npm
      - run: npm ci
      - run: npm run typecheck
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: npm
      - run: npm ci
      - run: npm test
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: web-bundle
          path: dist`,
      explanation: `Four independent jobs produce parallel evidence on a fresh runner, the workflow token is read-only for pull requests, and the build job uploads the bundle other environments promote. The setup action cache option keys package storage by the lockfile hash supplied internally by that action, keeping restores content-addressed; pin action versions in real repositories and require these job names in branch protection.`,
    },
    diagram: {
      title: "From pull request to gated merge to controlled deploy",
      caption: "Evidence first, refusal by branch rule, deployment as a separate privilege.",
      mermaid: `flowchart TD
 PR[Pull request opened] --> J[Parallel lint type test build jobs]
 J --> R{Required checks pass}
 R -->|no| X[Merge refused by branch protection]
 R -->|yes| M[Merge to main]
 M --> D[Deploy job: environment gate and OIDC]
 D --> P[Promote built artifact unchanged]`,
    },
  },
};
