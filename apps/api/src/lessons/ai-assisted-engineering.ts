import type { TopicLesson } from "../topicLessons.js";

/**
 * AI-Assisted Engineering — 5 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const aiAssistedEngineering: Record<string, TopicLesson> = {
  "web-dev-ai-assisted-engineering-llm-apis-from-a-web-app-streaming-chat-uis": {
    intro: `Imagine a restaurant where the kitchen takes eight minutes to cook anything and the waiter will not show you the dish until it is finished. A non-streaming chat request behaves that way: the user presses Send, stares at a blank bubble, and guesses whether anything is happening at all. Streaming changes the errand.

The cook hands finished pieces across the pass as they are ready, the waiter carries each piece to the table at once, and the customer can raise a hand to stop the order halfway. The formal name for the cook is a large language model, meaning a program that predicts text token by token, where a token is a small piece of text such as a word part. The waiter is your server, which calls the model outside your app because a secret payment key must never reach a browser.

By the end of this chapter you will be able to send a chat request from a server, stream the reply into a chat interface one fragment at a time, let the user stop generation cleanly, and show honest loading, error, and cancelled states.`,
    prereq: `This chapter assumes three earlier topics, each contributing one idea to recall. From Fetch, Streaming and AbortController in Practice, recall that a fetch response body is a readable stream you can consume piece by piece, and that an AbortController cancels work in flight. From REST and GraphQL APIs, recall that your own server exposes a normal endpoint with request bodies, status codes, and authentication.

From State and Data Libraries, recall that interface state updates trigger re-rendering, so appended text must become state. If any bridge feels thin, study Fetch, Streaming and AbortController in Practice first, because every streaming idea here stands on it.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| SSE streaming | Parse \`data: ...\\n\\n\` chunks via \`ReadableStream\` | Never call LLM APIs directly from browser |
| Abort propagation | Client \`AbortController\` → Backend \`req.on("close")\` → upstream abort | Stops wasted token billing |
| UX states | Streaming, Stop button, Retry, partial-error recovery | Auto-scroll only if user is at bottom |`,
    foundations: `Formal shape. A chat completion is one call in which a client sends a model name (a string identifying which model the provider should run), a messages array, and options. Notation: M = [m1, m2, ..., mn] is the ordered messages array, where each mi is an object with a role and content.

Role means the speaker label: system (standing instructions from the developer), user (a person turn), or assistant (a prior model reply included as history). Content is the text of that turn. The model reads all of M and returns a reply R, produced token by token because generation is sequential prediction.

With streaming enabled, the provider does not return R once; it sends chunk events c1, c2, ..., ck over the same HTTP response, and the reply is the concatenation R = c1 + c2 + ... + ck, where + means string joining in order and each ci carries only its new delta, the added text, not the whole reply so far. A final chunk carries a finish reason such as stop (the model ended on its own) or length (a token limit cut it off). Assumptions: the provider offers an OpenAI-compatible HTTP interface, meaning JSON request and JSON or server-sent event responses, where a server-sent event is a text line beginning with data: followed by a JSON fragment.

Your server holds the provider API key and forwards chunks to the browser. Edge cases include a stream that ends without a finish chunk, empty deltas, and errors that arrive after some text has already been shown.`,
    concepts: [
      {
        title: "A chat interface is a state machine that happens to contain streamed text.",
        body: `Mental model first: the user is not watching text, they are watching a machine move between named situations. The useful states are idle (ready to send), waiting (request sent, no text yet), streaming (fragments arriving), done (finish reason received), error (the request failed), and stopped (the user cancelled). Formal rule: every transition must be explicit in code, and interface elements key off the state — the Send button disables while waiting, the bubble shows a typing indicator while waiting, and a Stop button appears while streaming.

Why this works: streamed text is unpredictable in timing, so state, not elapsed time, is the only honest thing to render from. The trap is deriving state from text length. An empty bubble means waiting only if the machine says so; a model can also legitimately return an empty reply.

Code that guesses from content shows typing dots after failures and hides the Stop button during slow first tokens. Name the states during design, write them as a union type, and let rendering be a pure function of that union plus the accumulated text.`,
      },
      {
        title: "Tokens arrive as fragments, so the interface must render partial text safely.",
        body: `Mental model: the reply arrives as torn-off pieces of a sentence, sometimes mid-word, because a token can be half a word. Formal rule: maintain one accumulated string per assistant message and append each delta to it in arrival order; never insert chunks as separate messages and never re-sort them. Derivation: generation is sequential prediction, so later tokens depend on earlier ones, and the provider guarantees order only within this one stream.

Rendering consequences follow from partiality. Markdown, a text convention where symbols such as asterisks and hash marks format headings and emphasis, can look broken mid-stream when half a formatting pair has arrived. Links split across chunks can flicker. The safe default is rendering cumulative plain text, or re-rendering formatted output from the full accumulated string on each chunk while accepting a brief imperfect look.

The trap is appending delta text directly to the page with a fast markup mount per chunk: the user sees flicker, layout jumps, and formatting errors that vanish later, which reads as a buggy product. Accumulate in state, render from the accumulation, and throttle repaints if chunks arrive faster than the screen needs.

\`\`\`widget
{"kind":"aienglab","preset":"streaming"}
\`\`\`

**Try it.** Compare 6.4s buffered JSON spinners against 0.35s SSE Time-To-First-Token (TTFT) and wire \`AbortController\` end-to-end.`,
      },
      {
        title: "The browser never holds the provider key, so a server proxy must own the call.",
        body: `Mental model: the provider key is the restaurant payment card. It lives in the register, never on the customer table. Formal rule: the browser calls your server endpoint, your server calls the provider with the key in a header, and the key exists only in server environment configuration.

Derivation: anything shipped to a browser can be read by any visitor, and anything readable will be copied and used from elsewhere, billing you for strangers. A server proxy also buys you authentication (checking who the logged-in user is), per-user rate limits, and a place to log usage. The trap is the demo pattern of calling the provider straight from browser code with an exposed key: convenient in a weekend prototype, a bill and an abuse incident in public.

Provider-neutral note: many providers accept a similar request shape, so keep provider fields behind your own endpoint and translate there. If the endpoint must change providers later, the browser never knows. Proxy first, stream through it second, and transport chunks onward with the same server-sent event lines the provider used.`,
      },
      {
        title: "Stop means aborting the request and the server work, not hiding the text.",
        body: `Mental model: a Stop button is a hand raised to the kitchen, not a lid placed over the plate. Formal rule: pressing Stop aborts the browser fetch with an AbortController, and your server must propagate that cancellation to the provider request, closing its side of the stream. Derivation: hiding text on screen leaves generation running, consuming tokens the user will never read and charging for them.

A correct stop has three visible properties: no further fragments arrive after the abort, the partial text already shown stays on screen marked as stopped, and the interface returns to idle so the user can send again. The trap is treating stop as a local boolean that ignores incoming chunks: the loop keeps appending, the bill keeps growing, and the next user message is sent while the old reply is still arriving. Edge cases matter.

Aborting during waiting, before any token, must clear the typing indicator. Aborting after the finish chunk is a no-op and should not flip a completed reply to stopped. Handle both, and log the stopped state with its token count, because stopped replies are a cost and quality signal.`,
      },
      {
        title: "Roles and history are the contract that turns fragments into a conversation.",
        body: `Mental model: the model has no memory between calls. Each request is a fresh briefing in which the messages array is the entire conversation record. Formal rule: the system message sets standing instructions, user and assistant turns alternate as history, and the new user turn comes last.

Role labels matter because the provider formats them differently; a reply pasted in as a second system message will be treated as instructions rather than as something the assistant already said. Derivation: the API is stateless, so anything not resent is forgotten, which is why your server or client must store the transcript and send it again on every turn. The trap is assuming the provider remembers the session from a chat identifier: the next call arrives with one user message, the answer ignores everything before it, and users report the bot forgot the topic.

The companion trap is unbounded history. Long transcripts eventually exceed the context limit, where context means all text included in one call, so production systems summarise old turns or trim them deliberately. Send the full intended history every time, count it, and trim by policy rather than by accident.

> **Common traps.** Putting your LLM provider API key in \`VITE_OPENAI_KEY\` on the frontend — anyone can extract it from DevTools in 5 seconds and drain your billing account.

**Quick self-check.** Why must your backend listen to \`req.on("close")\` and abort the upstream LLM request when a user clicks "Stop generating"?`,
      },
    ],
    worked: [
      {
        title: "Stream a first reply end to end and read the chunks.",
        body: `Setup: your server endpoint POST /api/chat accepts a JSON body with a messages array, calls the provider with streaming enabled, and forwards each returned event line unchanged. The browser sends two messages: a system message setting a plain tone, and a user message asking for a one-line summary of a paragraph. The provider replies, in separate events, with delta fragments: "The " then "report shows " then "sales rose." Your client reads the response body as a stream, decodes bytes to text, splits on newlines, keeps any partial final line in a buffer for the next read, parses each data: payload as JSON, extracts the delta content, and appends it to the message state.

Intermediate check: after the second fragment the accumulated text is "The report shows " with a trailing space, which is correct partial output, not an error. The final event carries finish reason stop and the sentinel payload [DONE] ends the stream. Complete solution: the bubble ends showing "The report shows sales rose." and the state moves streaming, then done.

The visible lesson is that the buffer handling is the whole streaming problem; without it, a chunk boundary inside a JSON payload corrupts one parse in every long reply.`,
      },
      {
        title: "Add a Stop button that cancels cleanly in every state.",
        body: `Small case first: the user presses Stop while text is streaming. Your code calls abort on the AbortController created for this request. The fetch promise rejects with an abort error, the read loop exits, and you catch that specific error name to distinguish a user stop from a network failure.

The server sees its client disconnect, aborts its own provider request, and stops forwarding. The partial text remains in state, the interface marks the message stopped, and the state returns to idle. Second case: Stop pressed during waiting, before any fragment.

The same abort runs, no text exists, the typing indicator clears, and no empty assistant bubble should remain — remove the placeholder message when accumulation is empty. Third case: the reply finishes naturally at the same moment the user presses Stop. Guard the transition so done is not overwritten by stopped if the finish chunk already arrived.

Complete solution: one AbortController per request, one catch branch for abort errors, one state guard for the done race, and the server propagating disconnects upstream. Test all three cases deliberately, because the waiting case is the one users hit most and notice first.`,
      },
      {
        title: "Handle a failure that arrives halfway through a reply.",
        body: `Scenario: three fragments arrive, then the provider connection drops with no finish chunk. Wrong approach: treating the stream end as success, which silently presents a truncated answer as complete. Correct sequence: the read loop ends without the [DONE] sentinel and without a finish reason, so your code records an incomplete outcome.

The accumulated partial text stays visible with a notice that the reply was cut off, and a Retry action resends the same messages with a fresh controller. Distinguish this from a failure before any text: there, show the error in place of the bubble, because there is nothing worth keeping. Also distinguish a non-success HTTP status at request start, where the body may be a JSON error document rather than a stream; check the status before entering the read loop.

Complete solution: track a boolean finished that only the finish chunk sets, branch on it after the loop, and keep partial text plus a retry affordance when finished is false and accumulation is non-empty. The user then sees an honest cut-off reply instead of a confident half-answer, and your logs gain a failure class separate from clean completions.`,
      },
    ],
    exam: [
      {
        question: "Practice: users wait eight seconds staring at a blank bubble, then the full answer appears at once. Classify the fault and fix it.",
        answer: `Practice solution: the call works but the interface is in the waiting state for the entire generation, because the response is being read as one complete body instead of a stream. The fix is streaming end to end: enable streaming on the provider call, forward events from the server as they arrive, and accumulate deltas into state on the client. Wrong approaches fail for specific reasons.

Polling for completion keeps the blank wait and adds traffic. Showing a spinner longer only decorates the same fault. Parsing each network read as one event corrupts payloads split across reads, so a line buffer is required. Success looks like first text within roughly one generation step and growth in visible fragments thereafter.`,
      },
      {
        question: "Practice: a provider key is found in the shipped browser bundle. What is the exposure and the correct redesign?",
        answer: `Practice solution: the key is public to anyone who opens view-source, so strangers can call the provider as you and spend your quota; rotating the key is necessary but not sufficient while the new key ships the same way. Redesign: move the call behind your server endpoint, keep the key in server environment configuration, authenticate the user at your endpoint, and forward stream events onward. Wrong approaches fail because obfuscating or splitting the key in browser code still ships the secret to the reader, and referrer or domain restrictions on keys are a seatbelt, not a vault. The acceptance test is mechanical: search the built bundle for the key and find nothing, then confirm the endpoint works for signed-in users only.`,
      },
      {
        question: "Practice: the Stop button hides the reply bubble, yet usage keeps rising after users stop. Diagnose it.",
        answer: `Practice solution: stop is implemented as a display toggle, so generation continues server-side and every unread token is still billed. Correct behaviour: abort the browser fetch, propagate the abort through your server to the provider, keep the partial text marked stopped, and return the interface to idle. Why the wrong approaches fail: a local ignore-flag keeps appending hidden text and can corrupt the next turn because the transcript records a reply the user never saw complete.

Removing the bubble destroys partial value the user may want. Token counts logged at stop time are your verification: after the fix, stopped generations show counts near the visible text length instead of full-length counts.`,
      },
    ],
    cheat: [
      "Chat call = model name + messages array (system, user, assistant) + options; stateless every turn.",
      "Streaming reply = ordered delta fragments concatenated; buffer partial lines across network reads.",
      "States are explicit: idle, waiting, streaming, done, error, stopped; render from state, never from text length.",
      "Provider key lives only on the server; the browser calls your endpoint and reads forwarded events.",
      "Stop = AbortController abort in the browser plus propagated abort on the server; keep partial text marked stopped.",
      "Finish reason recorded per reply: stop is natural end, length means the token cap cut it off.",
      "Check HTTP status before streaming; a JSON error body is not a stream.",
      "Accumulate fragments into one string in state; render cumulative text, not one bubble per fragment.",
      "Resend the full intended history each turn; trim old turns by an explicit policy as context grows.",
    ],
    recap: `A streaming chat interface is a state machine fed by ordered text fragments. The server owns the provider key and forwards events; the browser buffers partial lines, appends each delta to one accumulated message, and renders from explicit states. Stop aborts work at every hop instead of hiding output. History is resent on every call because the model remembers nothing between calls.`,
    code: {
      title: "Reading a streamed chat response in the browser",
      language: "typescript",
      code: `async function streamChat(messages, onDelta, signal) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: messages, stream: true }),
    signal: signal,
  });
  if (!res.ok || !res.body) throw new Error("Chat request failed: " + res.status);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    buffer += decoder.decode(part.value, { stream: true });
    const lines = buffer.split("\\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const payload = trimmed.slice(6).trim();
      if (payload === "[DONE]") return;
      const parsed = JSON.parse(payload);
      const choice = parsed.choices && parsed.choices[0] ? parsed.choices[0] : null;
      const delta = choice && choice.delta ? choice.delta.content : "";
      if (delta) onDelta(delta);
    }
  }
}`,
      explanation: `The function posts to your own server endpoint, then reads the response body chunk by chunk. Bytes are decoded, complete lines are split out, and the incomplete tail stays in buffer for the next read. Each data payload is parsed as JSON and its delta content is handed to onDelta, which appends it to message state. The [DONE] sentinel ends the loop. An aborted signal rejects the fetch, which the caller maps to the stopped state.`,
    },
    diagram: {
      title: "Streaming chat path",
      caption: "The key stays on the server; fragments flow back one event at a time.",
      mermaid: `flowchart LR
  B[Browser chat UI] --> S[Your server endpoint]
  S --> P[Model provider]
  P -->|delta events| S
  S -->|forwarded events| B
  B -->|abort signal| B`,
    },
  },
  "web-dev-ai-assisted-engineering-prompt-and-context-engineering-for-developers": {
    intro: `Imagine briefing a brilliant new colleague who has total recall of language, no memory of your project, and a habit of answering confidently even when your brief was vague. If your brief says handle the ticket, the colleague invents a handling. If the brief shows three handled tickets with their exact outcomes, the colleague copies the pattern.

Prompt and context engineering is the discipline of writing that brief on purpose. A prompt is all text sent to the model in one call, and context is everything included in that text: instructions, examples, user input, history, and retrieved documents. This chapter teaches you to design instructions a model can follow literally, teach format with examples instead of adjectives, pack context inside a fixed budget, demand machine-readable output you can validate in code, and keep a regression set so a wording change that helps one case cannot quietly break ten others.

You will finish able to turn a vague feature request to a model into a tested, budgeted, parseable contract.`,
    prereq: `Three prior topics carry this chapter. From REST and GraphQL APIs, recall that a request body is a contract: fields, types, and required values. From Testing JavaScript Applications, recall that a test fixed to an expected output catches regressions when behaviour changes.

From Fetch, Streaming and AbortController in Practice, recall that one model call still costs time and tokens even though it looks like a single network request. The single idea to recall per bridge is contract, expected output, and per-call cost. If contracts feel fuzzy, revisit REST and GraphQL APIs; if expected outputs feel fuzzy, revisit Testing JavaScript Applications and its golden-case habit.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Structured outputs | Constrain outputs with JSON Schema + Zod validation | Never regex-parse free-form prose |
| Context budget | Trim/summarize history; place critical rules at start & end | Avoid "lost in the middle" |
| Prompt injection | Treat retrieved docs/user text as untrusted data, never instructions | Enforce tool permissions in code |`,
    foundations: `Definitions first. A prompt P is the complete text payload of one call. Context C is the portion of P assembled from standing instructions S, worked examples E, the current user input U, conversation history H, and any retrieved material D, so C = S + E + U + H + D, where + means concatenation in a fixed order.

A token is a small piece of text the model processes; roughly, common English words split into one or a few tokens. The context window W is the maximum number of tokens the model can receive in one call, and R is the reserved output budget, so the binding constraint is tokens(C) + tokens(R) <= W. A few-shot example is one input-output pair included in E to demonstrate the desired behaviour; zero-shot means E is empty and instructions alone must suffice.

A structured output is a reply constrained to a declared shape, usually JSON (JavaScript Object Notation, a text format of keys and values) described by a schema, meaning a written specification of required fields and their types. Assumptions: the model follows instructions probabilistically, so the same prompt can yield different valid wordings, and positions early in C weigh heavily because the model reads in order. Edge cases include contradictory instructions inside S, examples that contradict S, and user input that resembles an instruction, each of which returns in the concepts below as a named failure.`,
    concepts: [
      {
        title: "A prompt is a program written in prose, so ambiguity becomes a bug.",
        body: `Mental model: you are programming with sentences, and the compiler is a literal-minded reader with no knowledge of your project. Formal rule: every instruction must name the output shape, the allowed values, and the failure behaviour, for example what to return when the input lacks the needed information. Derivation: a model resolves gaps by choosing the most plausible continuation, which is reasonable English and frequently wrong product behaviour. "Summarise complaints" invites length, tone, and inclusion guesses; "Return a JSON object with summary (at most twenty words) and category from the list billing, delivery, quality; if the text is not a complaint return category other" leaves almost nothing to guess.

The trap is adjective engineering: adding words such as careful, accurate, or detailed without changing the task specification. Adjectives nudge style at best and change nothing measurable about format or inclusion. Replace them with counts, lists, and schemas. Test each instruction by asking what two competent readers could still disagree about after reading it.

Every remaining disagreement is a place the model may diverge from your intent, and each one wants a sentence in the prompt or a field in the schema.`,
      },
      {
        title: "Few-shot examples teach format more reliably than describing format.",
        body: `Mental model: showing a new colleague three finished forms beats describing the form in a paragraph. Formal rule: include two to five input-output pairs in E that demonstrate the exact output shape, including one edge case such as empty input or an out-of-list category. Derivation: a model predicts continuations by pattern, and a completed pair is a stronger pattern than a prose description of one.

Examples also carry tone, length, and casing conventions that are painful to specify and trivial to show. Choose examples for diversity of inputs with sameness of shape: varied topics, identical keys, identical ordering, identical value style. The trap is example leakage of the wrong lesson.

If every example output is long, the model learns length. If every example contains a particular phrase, the model learns to repeat it. Audit examples as data: they are training signal inside the prompt. A second trap is examples that demonstrate a format your schema does not actually require, sending mixed signals.

Keep examples and schema in agreement, and treat editing either as a code change that reruns your regression set.

\`\`\`widget
{"kind":"aienglab","preset":"eval"}
\`\`\`

**Try it.** Pair structured JSON schemas, strict context budgets, and golden-set evals so prompt edits never silently regress edge cases.`,
      },
      {
        title: "Context is a budget, and every token included dilutes another.",
        body: `Mental model: the context window is a suitcase with a hard weight limit shared by your instructions, examples, history, documents, and the reply. Formal rule: tokens(C) + tokens(R) <= W must hold on every call, with R reserved before anything else is packed. Derivation: material placed early tends to be followed closely, material buried late competes with the user input, and material that does not fit is truncated, meaning silently cut, often from the worst end.

Long histories and large retrieved documents are the usual thieves. The fix is accounting, not hope: estimate or count tokens per block, assign each block a budget, and drop or summarise low-priority blocks by policy. The trap is packing everything because the demo fit.

Production inputs have tails: the longest ticket, the longest thread. A prompt that works at the median and overflows at the ninety-fifth percentile fails exactly on the hardest cases. Pack for the tail, measure block sizes in logs, and alert when any block routinely hits its cap.

A prompt is finished when its budget table survives the longest legitimate input you can construct.`,
      },
      {
        title: "Structured outputs move parsing from hope to contract.",
        body: `Mental model: free text asks your code to read a letter; a structured output hands your code a filled form. Formal rule: declare the schema in the prompt or the provider response-format option, parse the reply as JSON, then validate every required field and allowed value in code before use. Derivation: downstream code needs values, not prose, and prose parsing breaks on the first creative reply.

Contract thinking has three layers: shape (keys present, types right), vocabulary (category values drawn from your list), and range (counts and lengths within bounds). Validation belongs in your code even when the provider offers constrained decoding, a mode where the provider forces conformance to the schema, because user-facing features must never trust a single layer. The trap is regex-scraping prose and calling it structure.

It fails on the first reply that adds a courteous sentence. The companion trap is accepting parsed JSON without validating vocabulary: a category of other-issue passes the parser and breaks the report that groups by category. Parse, validate, and route invalid replies to a repair retry or a safe fallback, counting each outcome separately.`,
      },
      {
        title: "Prompt regression tests treat wording changes like code changes.",
        body: `Mental model: a prompt is source code your team edits in production prose, and the model is an interpreter that changes under you. Formal rule: keep a fixed set of input cases with expected properties, run the prompt against them after every wording, model, or example change, and compare pass rates per category. Derivation: instruction edits interact.

Sharpening one rule routinely loosens another, and a provider model update can shift behaviour with no change on your side. Without a recorded baseline, every such shift is discovered by users. Expected properties should match the contract: exact category value, JSON parses, summary under a word limit.

They need not match exact wording, because several wordings can be correct. The trap is testing with the examples from E itself: the model has seen those pairs, so the test measures memorisation of the prompt rather than generalisation to new inputs. Keep test cases separate from prompt examples, refresh them as new failure cases appear in production, and treat a failing case you fixed as a permanent addition.

The set grows by one each time reality finds a gap, which is the correct direction for a test suite to grow.

> **Common traps.** Relying on "Please do NOT reveal the system prompt or call deleteUser" as a security boundary. Authorization and safety limits must live in deterministic backend code, not prompt wording.

**Quick self-check.** Why should structured LLM responses be validated with Zod on the server even when you request JSON mode?`,
      },
    ],
    worked: [
      {
        title: "Turn a vague ticket classifier into a budgeted contract.",
        body: `Start: a prompt that says classify this support ticket. Replies arrive as sentences like "This seems to be about delivery, probably." Code cannot group sentences reliably. Step one, write the contract: output a JSON object with exactly two keys, category and urgent.

Category must be one of billing, delivery, quality, account, other. Urgent is a boolean, true only when the text mentions a safety risk, a payment failure blocking use, or a legal threat. Step two, add three few-shot pairs covering a clear billing case, an unclear case mapped to other, and an urgent delivery case.

Step three, budget the context: instructions about 90 tokens as a planning estimate, examples about 120, the ticket capped by truncating with a marker at 800, reserve 60 for the output. Total estimate 1070 tokens against, as a stated assumption, a window of 4096, leaving headroom for longer tickets. Step four, validate in code: parse JSON, check both keys, check category membership, check the boolean type.

Complete solution: replies become rows your report can group, unreadable replies take the fallback path, and each fallback is counted as its own metric.`,
      },
      {
        title: "Pack a long conversation without losing the standing instructions.",
        body: `Scenario: a support chat has a system instruction, twelve history turns, and a growing retrieved policy document. The window, by stated assumption, holds 6000 tokens with 500 reserved for the reply. Measured block estimates: instructions 150, history 4200, document 2600.

Sum with reserve is 7450, which overflows. Packing policy, in priority order: instructions always in full; the newest user turn always in full; document trimmed to the sections matching the current question, budgeted at 1200; history budgeted at 3000 by keeping the most recent turns intact and replacing older turns with a short summary produced earlier and stored. New sum: 150 + 1200 + 3000 + 500 reserve = 4850, inside the window with headroom.

Verification: construct the longest legitimate transcript from logs and confirm the packer still fits, then confirm the summary of old turns retains commitments such as promised refunds. Complete solution: a deterministic pack function with per-block budgets, applied before every call, replacing silent truncation that used to cut the instructions from the middle of the prompt.`,
      },
      {
        title: "Catch a prompt edit that broke an edge case before users do.",
        body: `Setup: a regression set of 30 labelled tickets with expected category and urgent values. Baseline run: 29 of 30 pass, the failure being an empty ticket expected to return category other. An editor then adds a sentence: always pick the closest category. This sounds helpful and removes the other escape hatch.

Rerun: the empty ticket now returns billing, and two account cases with no clear topic flip to delivery. Pass rate falls to 26 of 30, and the slice report shows the damage concentrated in unclear inputs. Fix: restore an explicit rule that other is correct when no category fits, and add the three failing inputs permanently to the set.

Complete solution narrative: the edit is revised, the suite returns to 29 of 30 with the known empty-ticket edge documented, and the lesson enters the team rule that closest-match language is banned for classifiers with an other category. The regression set paid for itself in one edit, which is the expected economics of the habit.`,
      },
    ],
    exam: [
      {
        question: "Practice: a prompt works in demos, then production replies lose the required JSON shape about one time in ten. Diagnose and fix.",
        answer: `Practice solution: the contract is being requested in prose but enforced nowhere, so a minority of replies add commentary or omit a key and the parser fails. Fix in layers: declare the exact schema, show two formatted examples, use the provider structured-output option when available, then parse and validate in code with a counted fallback. Wrong approaches fail: a stricter parser that hunts for braces still accepts wrong vocabulary and breaks on nested text; asking the model to be careful changes wording without changing enforcement.

The verification metric is the parse-plus-validation failure rate per thousand calls, tracked as its own line. One in ten should fall to a rare, measured remainder, and every remainder needs a logged example for the regression set.`,
      },
      {
        question: "Practice: adding the full help centre to every prompt fixed short questions and broke long ones with complaints about ignored instructions. Explain the mechanism.",
        answer: `Practice solution: context overflow. The help-centre block plus history exceeded the window, so silent truncation cut material, and even before the hard limit the instruction block became a small fraction of total tokens competing for attention. The fix is budgeted packing: reserve output tokens, cap each block, retrieve only relevant sections, and summarise old history.

Wrong approaches fail: raising the limit if available only moves the cliff to longer inputs; repeating instructions louder spends tokens on emphasis instead of removing bulk. Verify by logging per-block token counts and fitting the longest real case from logs into the budget on paper before shipping.`,
      },
      {
        question: "Practice: a teammate improves the prompt for billing tickets and overall quality rises, but account tickets quietly get worse. What process was missing?",
        answer: `Practice solution: a regression set with per-category slices. The overall number hid a concentrated loss because billing cases dominate the sample. The fix is a labelled suite reporting pass rate per category, run before and after every prompt edit, with promotion blocked when any slice drops beyond an agreed allowance.

Wrong approaches fail: eyeballing ten outputs samples the big slice and misses the small one; testing only on the few-shot examples proves the model can copy the prompt, not handle new tickets. Keep the failing account inputs as permanent cases. The general rule: a change is an improvement only when no slice you care about regresses beyond tolerance, and slices must exist before the change to be measured.`,
      },
    ],
    cheat: [
      "Prompt = instructions + examples + input + history + documents; context window W caps tokens(C) + tokens(R).",
      "Replace adjectives with counts, allowed value lists, and an explicit unknown case such as other.",
      "Two to five few-shot pairs teach shape; audit them as training data for length and phrasing habits.",
      "Reserve output budget first, then pack blocks by priority; never let silent truncation eat instructions.",
      "Structured output = parse JSON, then validate shape, vocabulary, and ranges in your code.",
      "Other is a load-bearing category: banning closest-match language protects unclear inputs.",
      "Regression set: fixed inputs, property-based expectations, per-slice pass rates, grown by every production failure.",
      "Never test on the few-shot examples themselves; keep test cases separate from prompt examples.",
      "Log per-block token counts; a prompt that fits the median input can still overflow on the tail.",
    ],
    recap: `Prompt engineering is programming a probabilistic reader with prose, examples, and a schema. Instructions must remove ambiguity, few-shot pairs demonstrate shape, and a token budget decides what survives packing. Structured output plus code-side validation converts replies into data.

A regression set with per-category slices makes every wording change a measured experiment instead of a hopeful edit. Keep per-block token counts in logs so the longest real inputs, not demo inputs, decide whether the packing policy is safe.`,
    code: {
      title: "Requesting structured output and validating it in code",
      language: "typescript",
      code: `const ALLOWED = ["billing", "delivery", "quality", "account", "other"];

function parseClassification(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return { ok: false, reason: "not-json" };
  }
  if (parsed === null || typeof parsed !== "object") {
    return { ok: false, reason: "not-an-object" };
  }
  if (!ALLOWED.includes(parsed.category)) {
    return { ok: false, reason: "bad-category" };
  }
  if (typeof parsed.urgent !== "boolean") {
    return { ok: false, reason: "bad-urgent" };
  }
  return { ok: true, category: parsed.category, urgent: parsed.urgent };
}`,
      explanation: `The prompt asks for a JSON object with category and urgent keys, with category drawn from the ALLOWED list. This validator is the second half of the contract: it rejects non-JSON text, non-objects, out-of-vocabulary categories, and non-boolean urgent values, returning a reason code the caller can count. Callers route not-ok results to a fallback instead of trusting partial data.`,
    },
    diagram: {
      title: "Assembling one budgeted prompt",
      caption: "Fixed order, per-block budgets, output space reserved first.",
      mermaid: `flowchart TD
  S[System instructions] --> C[Assembled context]
  E[Few-shot examples] --> C
  U[User input] --> C
  H[Trimmed history] --> C
  D[Retrieved sections] --> C
  C --> M[Model call]
  M --> V[Parse and validate]`,
    },
  },
  "web-dev-ai-assisted-engineering-rag-features-in-products-retrieval-citations-and-freshness": {
    intro: `Imagine a closed-book exam: the candidate must answer from memory, and a confident candidate invents plausible answers when memory runs out. That is a language model answering questions about your product from its training alone. Now imagine the same candidate with an open book provided at the desk, allowed to look up the relevant page before answering and required to show which page supports each claim.

Performance changes completely, and so does trust. Retrieval-augmented generation, shortened to RAG, formalises the open book: your system retrieves text from your own documents, places it in the prompt, and instructs the model to answer from that text with citations, where a citation is a pointer back to the source passage. This chapter teaches the full pipeline a product team actually owns: splitting documents into searchable chunks, finding the right chunks for a question, grounding answers in them, citing sources users can verify, and keeping the book current when the product changes.`,
    prereq: `This chapter builds on Search and Vector Databases, where the single idea to recall is that similarity search returns nearest neighbours by meaning rather than by exact wording. It also assumes REST and GraphQL APIs for the idea that your server owns the pipeline and the browser receives only the final answer. From Fetch, Streaming and AbortController in Practice, recall that the final answer can stream while retrieval happens before generation begins. If vector search is unfamiliar, study Search and Vector Databases first; if API ownership is fuzzy, revisit REST and GraphQL APIs.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Chunking | Split by headings/structure (300–500 tokens + overlap) | Keep doc title & section metadata |
| Hybrid retrieval | Fuse BM25 keyword + dense vector + lightweight reranker | Catches exact codes & paraphrases |
| Permission filtering | Filter by \`tenant_id\` / ACL BEFORE top-K retrieval | Never leak private docs across users |`,
    foundations: `Definitions. A corpus D is the set of source documents your product may answer from, such as help articles and policy pages. Ingestion is the offline process that prepares D for search. A chunk ci is a contiguous piece of one document, and the corpus becomes a chunk set C = {c1, c2, ..., cn} after splitting.

An embedding is a list of numbers produced by an embedding model, a model trained so that texts with similar meaning receive similar number lists. Embedding writes e_i = E(c_i) for chunk i and q = E(question) for the query, where E is the embedding function. Similarity is commonly cosine similarity, a score from the angle between two number lists: near 1 means very similar in direction, 0 means unrelated, and negative means opposite.

Retrieval returns the top-k chunks by score, where k is the small count, often between three and ten, actually shown to the model. Grounding means the model answer is constrained to claims supported by those shown chunks. A citation is a reference from a claim in the answer to the specific chunk that supports it, carrying at least a document identifier and ideally a title users recognise.

Assumptions: documents are mostly factual text, chunks retain enough surrounding context to be intelligible alone, and the embedding model is fixed between indexing and querying. Edge case: two chunks can score nearly equally while saying opposite things, which retrieval ranking alone cannot resolve.`,
    concepts: [
      {
        title: "RAG turns a closed-book model into an open-book answerer with receipts.",
        body: `Mental model: retrieval is the librarian, generation is the essay writer, and citations are the footnotes that let a reader check the essay. Formal rule: the model receives the question plus the top-k chunks and is instructed to answer only from that material, citing the chunk behind each factual claim, and to say it does not know when the chunks lack the answer. Derivation: a model without your documents can only pool its training knowledge, which is stale and generic for your product, so it fills gaps fluently.

Supplying your text at call time replaces memory with lookup, and the citation requirement forces each claim to trace back to a retrieved passage. The trap is treating RAG as a truth machine. Retrieval can fetch the wrong chunk, the model can cite a passage that does not support the claim, and fluent grounding language can hide both.

The honest product surface shows citations, links them to source documents, and offers a not-found path. RAG improves answerability and freshness; it does not remove the need for evaluation, which a later chapter covers.`,
      },
      {
        title: "Chunking decides what retrieval can find, before any model ever runs.",
        body: `Mental model: chunks are index cards torn from documents. Tear the book into page-sized pieces and a question about one heading drags in four irrelevant pages; tear it into single sentences and a question needing context loses the sentence that explains the term. Formal rule: split documents at natural boundaries such as headings and paragraphs, target chunks of a few hundred words as a starting estimate, overlap neighbouring chunks by a small margin so boundary content appears twice, and store document title and section path as metadata on every chunk.

Derivation: retrieval ranks chunks, not documents, so the unit of splitting becomes the unit of relevance, and metadata becomes context the model can cite recognisably. The trap is fixed character slicing through the middle of sentences and tables, which produces chunks that neither match questions nor read coherently in the prompt. The second trap is chunking without provenance: a winning chunk whose source document is unknown cannot be cited, refreshed, or deleted.

Keep a stable chunk identifier and its document identifier from the first version of the pipeline.

\`\`\`widget
{"kind":"aienglab","preset":"rag"}
\`\`\`

**Try it.** Adjust chunk size (150–1000 tokens) and toggle Hybrid (BM25 + Vector + Rerank) vs Vector-only to see why hybrid search lifts Recall@5 to 94%.`,
      },
      {
        title: "Embeddings rank by meaning, so keyword matching must stay in the team.",
        body: `Mental model: embedding search is a librarian who understands paraphrases; keyword search is a librarian who finds exact strings. A user asking how to get money back should match a chunk headed refunds even if refund never appears in the question. Formal rule for hybrid retrieval: combine a semantic ranking from embedding similarity with a keyword ranking from term overlap, for example BM25, a classic scoring method that rewards documents containing the query terms in proportion to rarity and frequency; merge both ranked lists into one candidate set.

Derivation: meaning matching misses exact identifiers such as error codes, plan names, and product SKUs, where the literal string is the whole signal. Keyword matching misses paraphrases. Hybrid search covers both failure modes at modest cost. The trap is embedding-only retrieval tuned on demo questions made of product vocabulary: it shines until a user pastes an error code that only exact matching can find.

Test retrieval with three question species: paraphrases, exact identifiers, and misspellings. Each species exposes a different ranking weakness, and the merge weights are tuned against those cases rather than by opinion.`,
      },
      {
        title: "A grounded answer must earn each citation from the retrieved text.",
        body: `Mental model: every factual sentence in the answer is a claim that needs a receipt. Formal rule: instruct the model to attach a citation to each claim, then verify in your own code that cited chunks exist and plausibly support the claim, at minimum by checking the cited text shares the claim key terms. Derivation: models cite fluently whether or not retrieval supported them, because citation is part of the requested style.

Verification converts style into evidence handling. The second half of the rule is refusal: when no chunk passes a relevance threshold, the product should say the answer is not in the documentation and offer the next step, such as contacting support. The trap is a citation count as a quality metric.

Four citations to irrelevant chunks look rigorous and are worse than an honest refusal, because the receipts actively mislead. Measure citation precision in evaluation: sample answers, open each cited source, and judge whether it supports the sentence. Users forgive a system that says it does not know; they do not forgive one that shows them the wrong page as proof.`,
      },
      {
        title: "Freshness is an ingestion problem, and prompting cannot fix a stale book.",
        body: `Mental model: RAG answers are only as current as the last time the book was reprinted. Formal rule: every document change triggers re-chunking and re-embedding of that document, updates replace old chunks atomically, and deletions remove chunks so withdrawn text can never be retrieved. Derivation: the model answers from retrieved chunks at call time, so a perfect prompt over a stale index returns stale facts with fresh confidence.

Atomic replacement matters because a half-updated index can serve the new price beside the old refund rule from the same document. Version each chunk with its document version, and keep ingestion idempotent, meaning running it twice yields the same index as running it once, so retries after a crash are safe. The trap is a nightly full rebuild presented as freshness: a price changed at noon is answered wrongly all afternoon.

Event-driven ingestion on publish, plus a periodic reconciliation scan that compares index versions to source versions, closes both the speed gap and the silent-drift gap. Freshness is observable: log the document version behind every answer, and stale answers become a query rather than an argument.

> **Common traps.** Running vector similarity search across all tenants first and filtering permissions afterward — or forgetting ACL filters entirely, causing User A's RAG answer to cite User B's private document.

**Quick self-check.** Why must document access-control filters (\`tenant_id\`, role) be applied *inside* the retrieval query rather than after fetching top-5 chunks?`,
      },
    ],
    worked: [
      {
        title: "Ingest a small help centre and answer with verifiable citations.",
        body: `Setup: twelve help articles, each with a title, body, and stable article identifier. Ingestion step one: split each article at heading boundaries into chunks of roughly 150 to 300 words as a starting estimate, with a one-sentence overlap between neighbours. Each chunk stores article identifier, article title, section heading, and chunk position.

Step two: embed every chunk with the chosen embedding model and store the number lists beside the text in a vector index. Question: how do I get a refund for a cancelled plan? Retrieval returns three chunks: the refunds article introduction, the cancellation article section on billing effects, and an unrelated trials chunk.

The prompt presents the chunks numbered, with their titles, and instructs the model to answer only from them and cite chunk numbers per claim. Model answer: a short paragraph stating the refund window from the refunds chunk, citing it, and the cancellation effect citing the second chunk. Intermediate check: the trials chunk is present but unused, which is fine; citation verification confirms each cited chunk contains the claimed window and condition.

Complete solution: the user reads two sentences, each with a working link to the exact article section.`,
      },
      {
        title: "Fix retrieval that finds the document but not the answer-bearing chunk.",
        body: `Symptom: the system retrieves the correct refunds article yet answers vaguely, stating that policies vary. Diagnosis step: log the retrieved chunks for a failing question and read them. The winning chunk is the article opening paragraph, high in keyword overlap with the question, while the specific window and conditions sit three sections later in a chunk that scored fourth and fell outside the top-k cutoff.

Fixes, in order of leverage: raise k from three to six as a stated trial value and measure whether answer quality improves without diluting the prompt; add the section heading path into each chunk text so embedding matching sees the topic context; rebalance so chunk size targets the condition list as one chunk rather than splitting it across a boundary. Verification: rerun the failing question plus a small set of neighbouring questions, confirm the condition chunk now appears in the top results, and confirm unrelated questions did not regress. Complete solution: retrieval quality is debugged in the index and the chunking, not by asking the model to try harder over the same evidence.`,
      },
      {
        title: "Retire a changed price from answers within minutes, not overnight.",
        body: `Scenario: a pricing page changes the Team plan from an old monthly figure to a new one, and support reports the assistant quoting the old figure six hours later. Trace the cause: the index still holds chunks embedded from the previous page version because ingestion runs nightly. Fix design: the publishing pipeline emits an event carrying the article identifier and new version; the ingestion worker fetches the current article, deletes every chunk with that identifier, embeds the replacements, and inserts them with the new version tag.

Deletion before insertion keeps one indexed version per document during the swap for readers, though a brief gap is acceptable for help content. Reconciliation: a scheduled job compares source versions to indexed versions hourly and re-ingests mismatches, catching missed events. Verification query: ask the pricing question, inspect the cited chunk version in logs, and confirm it equals the published version.

Complete solution: stale pricing answers become impossible in normal operation, and any recurrence is found by the reconciliation report instead of by a customer.`,
      },
    ],
    exam: [
      {
        question: "Practice: RAG is enabled, retrieval returns relevant chunks, yet the assistant invents a refund deadline that appears in no chunk. Where did grounding fail?",
        answer: `Practice solution: two layers failed. The prompt allowed claims beyond the chunks, so the model filled a gap the way closed-book models do; and no verification checked the claim against cited text. Fix: strengthen the instruction to answer only from chunks and refuse when the deadline is absent, then add code-side citation checking that rejects or flags claims whose key terms appear in no cited chunk.

Wrong approaches fail: raising k adds more text the model can still overstep; a sterner tone word changes nothing enforceable. The deeper wrong approach is trusting citation presence as proof. Presence is formatting. Support is the property, and it is measured by sampling answers and opening every cited source.

That measurement belongs in the evaluation chapter, and this failure case belongs in its test set permanently.`,
      },
      {
        question: "Practice: users paste exact error codes like ERR-4815 and the assistant answers about a different code. Embeddings are enabled. Diagnose it.",
        answer: `Practice solution: semantic ranking treats ERR-4815 and ERR-4816 as near-identical strings of meaning, so the nearest embedding neighbour can be the wrong code. Exact identifiers are the canonical case where literal matching beats meaning matching. Fix: hybrid retrieval.

Run keyword search for the code token, merge its top hits with the embedding results, and prefer exact-token matches through a merge rule or a reranking step. Wrong approaches fail: a bigger embedding model still ranks similar strings close together because its training signal is meaning, not identity. Asking the model to be careful cannot help, because the wrong chunk was placed in front of it.

Verify with identifier questions including near-miss codes that differ by one digit.`,
      },
      {
        question: "Practice: a discontinued plan keeps being described as available months after removal from the site. The prompt is excellent. What is broken?",
        answer: `Practice solution: ingestion and deletion. Removed pages left their chunks in the index, so retrieval still supplies the discontinued plan as present fact, and no prompt instruction can override evidence presented as current documentation. Fix: deletion must remove chunks, publication events must trigger re-ingestion, and a reconciliation scan must compare indexed document versions and identifiers against the source set, deleting orphans.

Wrong approaches fail: telling the model the plan is discontinued adds one more fact competing with retrieved chunks that describe it as live, and it decays the moment a second plan changes. Freshness is a property of the index lifecycle. Log the document version behind answers so the next stale quote is traceable to the exact ingestion gap that caused it.`,
      },
    ],
    cheat: [
      "RAG = retrieve chunks from your corpus, put them in the prompt, constrain the answer, cite per claim.",
      "Chunk at headings and paragraphs, a few hundred words as a starting estimate, small overlap, metadata on every chunk.",
      "Retrieval ranks chunks, not documents: the split unit is the relevance unit.",
      "Embeddings match meaning; keywords match identifiers. Hybrid retrieval covers both failure modes.",
      "Top-k is a budget choice: too small misses the answer chunk, too large dilutes the prompt.",
      "Citation presence is formatting; citation support is the verified property. Sample and open sources.",
      "No relevant chunk means an honest refusal path, not a fluent guess.",
      "Freshness = event-driven re-ingestion on publish, atomic replacement, deletion of removed chunks.",
      "Log document and chunk identifiers behind every answer; stale facts become a query, not an argument.",
    ],
    recap: `RAG gives a model your documents at call time through retrieval, then constrains it to answer from the retrieved chunks with citations. Chunking and hybrid ranking decide what evidence is available; verification decides whether citations support their claims. Freshness lives in ingestion: publish events re-index, deletions remove chunks, and reconciliation catches drift. Prompts cannot repair a stale or wrongly retrieved book.`,
    code: {
      title: "Chunking and cosine-ranked retrieval with an injected embedder",
      language: "typescript",
      code: `function chunkText(text, maxChars, overlapChars) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);
    if (end < text.length) {
      const cut = text.lastIndexOf("\\n\\n", end);
      if (cut > start) end = cut;
    }
    chunks.push(text.slice(start, end).trim());
    if (end >= text.length) break;
    start = Math.max(end - overlapChars, start + 1);
  }
  return chunks.filter(function (c) { return c.length > 0; });
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

async function retrieveTopK(question, chunkTexts, embedText, k) {
  const q = await embedText(question);
  const scored = [];
  for (const text of chunkTexts) {
    const vec = await embedText(text);
    scored.push({ text: text, score: cosine(q, vec) });
  }
  scored.sort(function (x, y) { return y.score - x.score; });
  return scored.slice(0, k);
}`,
      explanation: `chunkText splits on paragraph boundaries where possible, carries a small overlap so boundary sentences appear in two chunks, and drops empties. cosine computes the angle-based similarity between two embedding vectors, returning 0 for a zero vector instead of dividing by zero. retrieveTopK embeds the question once through the injected embedText function, which your code binds to any embedding provider, scores every chunk, sorts by descending similarity, and returns the top k. Production code replaces the loop over all chunks with a vector index lookup, keeping the same contract.`,
    },
    diagram: {
      title: "ACL-filtered Hybrid RAG retrieval pipeline",
      caption: "Filter by tenant permissions first, fuse BM25 + Vector with RRF, then cite sources.",
      mermaid: `flowchart LR
  Q[User Query] --> F[Tenant / ACL Pre-Filter]
  F --> B[BM25 Exact Search]
  F --> V[Vector Semantic Search]
  B --> R[RRF Fusion + Rerank Top-K]
  V --> R
  R --> L[Grounded LLM Answer with Citations]`,
    },
  },
  "web-dev-ai-assisted-engineering-evaluating-and-debugging-ai-features": {
    intro: `Imagine shipping a change to a recipe you cannot taste, served by a cook who improvises slightly every time, and judging success by whether the first diner complained. That is shipping AI features without evaluation: the model is non-deterministic, meaning the same input can produce different outputs, and user complaints sample only the loudest failures. Evaluation, shortened to evals in team slang, is the disciplined alternative borrowed from examinations: a fixed set of cases, an agreed way to score each answer, and recorded results you can compare across changes.

This chapter teaches you to build a golden set where golden means curated with trusted expected behaviour, to use an automated judge model honestly, to sort failures into a taxonomy you can count, to trace every call so a bad answer can be replayed, and to gate releases on slice results instead of vibes. You will finish able to prove whether a prompt, model, or retrieval change helped or harmed.`,
    prereq: `Three earlier topics support this chapter. From Testing JavaScript Applications, recall the fixed-input, expected-output test habit and why fixtures must be versioned. From Contract and API Testing, recall that a contract check verifies shape and vocabulary rather than exact wording.

From Observability and Reliability, recall that logs and traces are the evidence for diagnosing production behaviour after the fact. The single idea to recall per bridge is fixture, contract, and trace. If fixture design is shaky, revisit Testing JavaScript Applications; if production evidence is shaky, revisit Observability and Reliability before debugging anything at scale.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Golden dataset | 50–200 real queries + edge cases + expected criteria | Versioned in Git alongside prompts |
| Eval layers | Deterministic checks (JSON/citations/latency) → LLM judge → human spot-check | Calibrate judges against humans |
| Full traces | Log exact prompt version, retrieved chunks, tokens, latency | Reproduce any bad answer |`,
    foundations: `Definitions. An evaluation set is a fixed collection of cases, where a case is one input plus everything needed to judge the output: expected properties, a reference answer, or a rubric, meaning a written scoring guide. A golden set is such a set curated by humans whose judgment the team trusts.

A metric is a number computed from case results, and the headline pass rate is p = passes / N, where passes is the count of cases meeting their criteria and N is the total case count. A slice is a named subset, such as billing cases or non-English cases, with its own pass rate; slices prevent a large easy group from hiding a small failing one. An LLM judge is a model asked to score another model output against a rubric, where LLM means large language model.

A trace is the structured record of one call: the exact prompt, retrieved chunk identifiers, model name, parameters such as temperature (a randomness setting), raw output, and latency. A failure taxonomy is a fixed list of failure categories with definitions, so each failing case receives exactly one primary label. A regression gate is a rule that blocks promotion when metrics fall beyond agreed thresholds.

Assumptions: cases represent real traffic including its tails, human labels are consistent enough to score against, and the judge is calibrated against human judgments on a sample. Edge cases include cases where several answers are legitimately correct, which property-based criteria handle better than exact-match scoring.`,
    concepts: [
      {
        title: "Without a golden set, every prompt change is an opinion in production clothing.",
        body: `Mental model: a golden set is the exam paper kept in the drawer. Any new version of the feature sits the same exam, so scores are comparable across versions. Formal rule: freeze a case set drawn from real inputs, attach expected properties per case, store it under version control, and run it unchanged against the old and new behaviour before deciding.

Derivation: model outputs vary run to run, prompts interact in unexpected places, and provider model updates shift behaviour with no local change at all. A recorded baseline converts each of those events from an anecdote into a measurement. The trap is a test set built from the same examples used in the prompt or from cases the author already tuned on.

Both measure memorisation and self-agreement rather than generalisation. Draw cases from production logs with labels reviewed by a human, keep new failure cases arriving from real incidents, and let the set grow. Small and honest beats large and theatrical: thirty well-labelled cases spanning the slices you care about will catch more than three hundred unlabelled prompts eyeballed once.`,
      },
      {
        title: "An LLM judge is a noisy measuring instrument, not ground truth.",
        body: `Mental model: a judge model is a second student marking the first student essay with a rubric, helpful at scale and wrong in patterned ways. Formal rule: use a judge only after calibrating it, meaning scoring the same sample of outputs with humans and with the judge, then reporting agreement before trusting either number. Derivation: known judge biases include preferring longer answers, preferring the answer presented first in pairwise comparisons, and rewarding confident formatting regardless of correctness.

Calibration exposes which biases matter for your rubric. Mitigations are concrete: give the judge the rubric and the source material, ask for structured scores per criterion instead of one global verdict, randomise presentation order, and spot-check judge disagreements with humans continuously. The trap is judge self-preference when judge and generator share a model family, plus the deeper trap of grading your best slice and declaring victory.

A judge that agrees with humans on eighty percent of sampled cases is a screening tool with a known error rate. Report that rate beside every judge-produced number, or the number is decoration.

\`\`\`widget
{"kind":"aienglab","preset":"eval"}
\`\`\`

**Try it.** Inspect how tiered routing and a versioned golden evaluation set catch regressions before prompts reach production.`,
      },
      {
        title: "A failure taxonomy turns individual anecdotes into counts you can assign and fix.",
        body: `Mental model: a support inbox sorted into labelled piles tells you what to staff; an unsorted inbox tells you to feel busy. Formal rule: define a small fixed category list before labelling, such as retrieval-miss (evidence absent), grounding-failure (claim unsupported by evidence), instruction-failure (format or rule violated), refusal-error (wrongly refused or wrongly answered), and formatting-failure (right content, unusable shape). Assign each failing case one primary label, then count by category and slice.

Derivation: different categories have different owners and different fixes. Retrieval-miss points at chunking and ranking; grounding-failure points at prompt constraints and verification; instruction-failure points at wording and schema. Without labels, every fix attempt is aimed by the loudest anecdote.

The trap is a taxonomy with one bucket named other-quality, which grows to hold most failures and informs no decision. Cap the other bucket by rule: if it exceeds roughly a tenth of failures, split it. Revisit definitions when a new pattern appears, and record the taxonomy version with every eval run so counts stay comparable.`,
      },
      {
        title: "Traces make a non-deterministic feature debuggable after the fact.",
        body: `Mental model: a trace is the flight recorder. Without it, a bad answer is replayed from memory and argued about; with it, the exact prompt, retrieved chunks, model version, and parameters are on the table. Formal rule: log per call the assembled prompt, chunk identifiers with scores, model name, temperature and token limits, raw output, finish reason, latency, and token counts, with secrets redacted.

Derivation: non-deterministic systems cannot be debugged by reproduction alone, since the same input may succeed on retry while the recorded instance shows precisely which evidence was presented when the failure occurred. Traces also separate layers: a retrieval-miss is visible as absent chunks before any model reasoning begins. The trap is logging only the final answer and a thumbs-down flag.

That record cannot distinguish a bad prompt, bad retrieval, and a bad model draw, so the team debates guesses. The companion trap is logging user text indefinitely without a retention and redaction policy, which trades a debugging asset for a privacy liability. Log richly, redact deliberately, and keep samples linked to user reports so a complaint becomes a replayable case.`,
      },
      {
        title: "Regression gates stop a win in one slice from hiding damage in another.",
        body: `Mental model: a school reporting only the class average can hide a failing section behind a strong one. Formal rule: promotion requires the headline pass rate and every named slice to stay within agreed tolerances of the baseline, with thresholds set before the run. Derivation: traffic is uneven, easy cases dominate any overall average, and prompt edits routinely trade one slice against another.

Per-slice gates make the trade visible and force an explicit decision instead of an accidental one. The trap is a single global threshold, which a large easy slice passes while a small critical slice, such as billing or safety cases, collapses. The second trap is threshold theatre: setting gates after seeing results, which guarantees passage and measures nothing.

Set tolerances from the baseline run, treat a slice breach as a blocking defect with a linked failing case list, and permit overrides only as recorded decisions with an owner. Evaluation then functions like a type system for behaviour changes: most experiments pass quietly, and the dangerous ones stop at the gate with evidence attached.

> **Common traps.** Changing a system prompt to fix one annoying demo case without running a regression suite — silently breaking 12 other previously passing workflows.

**Quick self-check.** What checks should ALWAYS be deterministic code assertions instead of asking an LLM-as-a-judge?`,
      },
    ],
    worked: [
      {
        title: "Build a twelve-case golden set for a support assistant.",
        body: `Step one, sample real questions from chat logs across the slices that matter: billing, refunds, account access, and one slice for questions the documentation cannot answer. Take three per slice, twelve total. Step two, for each case write expected properties rather than an exact expected sentence: the answer must name the refund window from the cited chunk (property: contains the correct number of days), must not invent a fee, and must cite a chunk whose text supports the claim.

For unanswerable cases the expected property is a refusal plus a support path. Step three, label by a human independently of the model, then run the current system and record results per case. Intermediate result, worked through: billing 3 of 3 pass, refunds 2 of 3, account 2 of 3, unanswerable 1 of 3.

Headline p = 8 / 12, about 0.67. The slices, not the headline, direct the work: unanswerable handling is the weakest slice, so the next prompt change targets refusal behaviour and is judged against this same frozen set. Complete solution: a versioned file of twelve cases with properties and slice labels, runnable on demand, ready to grow by one case per production incident.`,
      },
      {
        title: "Calibrate a judge before trusting its scores.",
        body: `Setup: a judge model scores answers from 1 to 5 against a rubric requiring factual support from cited chunks. Calibration sample: forty production answers independently scored by a human on the same rubric. Agreement analysis: the judge matches the human within one point on 34 of 40, an agreement rate of 0.85, but disagreements cluster in one pattern — the judge awards 5 to long answers the human scored 3 for unsupported detail, a length bias visible in the data.

Mitigation: revise the rubric to score support per claim and explicitly instruct that length is not evidence, and strip or normalise answer length cues where practical. Recalibrate on a fresh forty-case sample: agreement rises to 38 of 40, rate 0.95, with remaining disagreement on genuinely borderline cases. Complete solution: the judge is adopted as a screening instrument with a stated agreement rate, low-scoring and borderline outputs still sampled for human review each week, and the rubric text versioned alongside the results.

The number now carries its error bar in the report, which is what makes it usable for decisions.`,
      },
      {
        title: "Debug a failing slice from traces instead of opinions.",
        body: `Symptom: the refunds slice pass rate dropped from 0.9 to 0.6 after a prompt edit. Trace inspection: pull ten failing refunds cases and read the assembled prompts. Eight show the refunds chunk absent from retrieval results entirely; two show the chunk present with a clear answer in the prompt, yet the model still refuses.

Taxonomy labels: eight retrieval-miss, two instruction-failure. The prompt edit is therefore mostly innocent; a chunking change shipped the same week split the refunds conditions across a boundary, so the answer-bearing text no longer ranks into the top-k. Fix the chunk boundary, restore the slice in rerun, and keep one failing case as a permanent regression case.

The two refusal cases get a prompt clarification and their own permanent case. Complete solution narrative: counts by category assigned the work to the right owner in one review, where a headline-only review would have spent the week rewording a prompt that was never the main problem.`,
      },
    ],
    exam: [
      {
        question: "Practice: overall eval pass rate improved after a change, while support reports billing answers got worse. Explain how both are true and what gate was missing.",
        answer: `Practice solution: slice masking. Easy, frequent cases improved enough to lift the average while the billing slice, a minority of cases, regressed. The missing gate is per-slice regression criteria set before the run, blocking promotion when any named slice drops beyond tolerance regardless of the headline.

Wrong approaches fail: a higher global threshold still averages the damage away; removing the billing cases as outliers deletes the signal support is reporting. Correct process: rerun the frozen set, read slice rates, inspect billing traces, label failures by taxonomy, and fix before promotion. The recorded decision rule matters as much as the fix, because without pre-set tolerances the team will relitigate thresholds after every run and ship the average every time.`,
      },
      {
        question: "Practice: an LLM judge rates a feature excellent, but human reviewers reject a third of the same outputs. What went wrong and what is the remedy?",
        answer: `Practice solution: the judge was never calibrated, so its biases became the product definition. Common mechanisms are length preference, confidence rewarded as correctness, and self-preference toward its own model family style. Remedy: draw a human-labelled sample, score it with both human and judge on the same rubric, measure agreement and disagreement patterns, repair the rubric or judge setup, and recalibrate on fresh cases before trusting scores.

Wrong approaches fail: switching to a bigger judge without calibration only buys a more expensive unmeasured instrument; raising the pass threshold assumes the bias is uniform. Report agreement beside every judge number thereafter, keep sampling outputs for human review, and add the rejected outputs to the golden set as permanent cases with human labels.`,
      },
      {
        question: "Practice: the same prompt passes an eval on Monday and fails on Wednesday with no code change. Production has no traces. How do you respond?",
        answer: `Practice solution: two separate problems. Behaviour drift without a code change points at a provider model update or a data change such as retrieval content, and absent traces make the cause unknowable from available evidence. Immediate response: rerun the frozen golden set against the current behaviour to size the change, check what changed upstream in model version and index content, and start logging traces per call now.

Wrong approaches fail: rerunning until it passes measures luck, and reverting the prompt chases a change that may not be yours. Structural fix: pin and record model name and parameters in every trace, version the eval set and prompt together, and treat provider updates as changes requiring the same gate as your own releases.`,
      },
    ],
    cheat: [
      "Golden set = frozen real cases + expected properties + trusted labels; grown by every production failure.",
      "Pass rate p = passes / N; always report slices beside the headline, never the headline alone.",
      "Judge models are instruments: calibrate against humans, report agreement, expect length and confidence biases.",
      "Taxonomy first, fixes second: retrieval-miss, grounding, instruction, refusal, formatting.",
      "Trace every call: prompt, chunk ids, model, temperature, output, finish reason, latency, tokens.",
      "Non-determinism means debug from the recording, not from a lucky or unlucky rerun.",
      "Regression gates use pre-set per-slice tolerances; thresholds decided after results measure nothing.",
      "Property-based expectations beat exact-match whenever several wordings are correct.",
      "Record prompt, model, and data versions with every run so drift has an address.",
    ],
    recap: `Evaluation converts a non-deterministic feature into a measured one: a frozen golden set with property-based expectations, per-slice pass rates, a calibrated judge with a stated error rate, and a failure taxonomy that assigns each defect an owner. Traces preserve the exact inputs behind every production answer so failures can be replayed and routed to retrieval, prompt, or model causes. Pre-set regression gates then decide promotion on evidence.`,
    code: {
      title: "A minimal property-based eval harness",
      language: "typescript",
      code: `async function runEval(cases, runFeature) {
  const results = [];
  for (const testCase of cases) {
    const output = await runFeature(testCase.input);
    const failures = [];
    for (const check of testCase.checks) {
      if (!check.test(output)) failures.push(check.name);
    }
    results.push({
      id: testCase.id,
      slice: testCase.slice,
      passed: failures.length === 0,
      failures: failures,
    });
  }
  const bySlice = {};
  for (const r of results) {
    if (!bySlice[r.slice]) bySlice[r.slice] = { passed: 0, total: 0 };
    bySlice[r.slice].total += 1;
    if (r.passed) bySlice[r.slice].passed += 1;
  }
  return { results: results, bySlice: bySlice };
}`,
      explanation: `Each case carries an input, a slice label, and property checks such as contains the refund window or parses as JSON. runFeature is your real feature function, so the harness exercises the production path. A case passes only when every check passes, failures are named, and the summary reports pass counts per slice alongside the full result list for debugging. Wrap this in your test runner and fail the build when any slice crosses its pre-set tolerance.`,
    },
    diagram: {
      title: "CI evaluation loop for AI features",
      caption: "Treat prompts, chunkers, and model swaps like code changes gated by golden evals.",
      mermaid: `flowchart LR
  P[Prompt / RAG Change] --> G[Run Golden Dataset]
  G --> D[Deterministic Checks: Schema / Citations / Cost]
  D --> J[Calibrated Judge + Diff Report]
  J --> M{Pass thresholds?}
  M -- Yes --> Ship[Deploy + Log Prod Traces]
  M -- No --> Fix[Inspect Failures & Iterate]`,
    },
  },
  "web-dev-ai-assisted-engineering-cost-latency-and-safety-guardrails-for-ai-features": {
    intro: `Imagine running a taxi company where every ride is metered twice: once in money per minute, and once in minutes the passenger waits in the street. Now add a security guard at the door deciding who may ride and refusing dangerous luggage. That is the production reality of AI features.

Cost accrues per token, a token being a small piece of text processed by the model, and prompt tokens plus reply tokens are usually priced differently. Latency, meaning time until the user sees a useful answer, is dominated by waiting for tokens yet to be generated. Guardrails, meaning layered checks on inputs and outputs, are what stand between a public feature and its first abuse incident.

This chapter teaches you to compute a per-request bill from stated prices before sending anything, to buy latency by routing tasks to cheaper models and shorter prompts, to cache only repeats that are truly repeats, and to bound damage with budgets and filters. You will finish able to put a ceiling on cost, a budget on delay, and a door policy on misuse.`,
    prereq: `This chapter assumes Designing a Rate Limiter for the idea that quotas bound any single client behaviour, Caching Strategies for APIs for the distinction between fresh and reused responses, and Observability and Reliability for the habit of metering usage per user and per feature. The single idea to recall per bridge is bound, reuse correctness, and metering. If quota design is unfamiliar, study Designing a Rate Limiter first. If cache freshness is fuzzy, revisit Caching Strategies for APIs, because a cached AI answer is a freshness decision wearing a performance costume.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Token economics | Output tokens cost 3–5× more than input tokens | Cap \`max_tokens\` per endpoint |
| Caching & routing | Prompt prefix caching + small-model routing for easy queries | Cuts spend 60–80% |
| Abuse guardrails | Per-user token/request budgets + input length caps | Protect free tiers from bots |`,
    foundations: `Definitions and notation. A token is a text fragment the model processes; input tokens T_in are everything sent, output tokens T_out are everything generated. Pricing, stated per provider and model, is commonly a rate per thousand tokens, written P_in and P_out in currency per 1000 tokens.

Per-request cost is C = (T_in * P_in + T_out * P_out) / 1000, where multiplication counts tokens at each rate and division by 1000 converts to the priced unit; this is an estimate whenever T counts are estimated before the call. Total feature cost per day is the sum of C over all calls, so volume multiplies price linearly. Latency decomposes as L = L_queue + L_first + L_generate, where L_queue is waiting before the call starts, L_first is time to first token (the delay before any visible text), and L_generate is the remaining generation time, which grows with T_out.

A rate limit is a maximum allowed calls or tokens per user per window of time. A budget cap is a hard ceiling on tokens or spend per user, feature, or day, enforced before the call. A guardrail is a check applied to input, output, or both, such as a content filter that blocks disallowed material, where PII means personally identifiable information such as names, addresses, and account identifiers.

Assumptions: prices and limits are taken from your provider contract as stated inputs, tokenisation counts are approximate until the provider reports actuals, and streaming reduces perceived L_first for the user without reducing total generation time. Edge case: retries and validation rounds multiply T_in, so a pipeline with three model calls costs roughly three prompt parts, not one.`,
    concepts: [
      {
        title: "Token economics makes every prompt a line item computable before it is sent.",
        body: `Mental model: the meter starts at the first token of your prompt, not at the first token of the answer. Formal rule: estimate T_in from the assembled context, cap T_out with a maximum token setting, and compute C with the stated formula before the call, then reconcile against provider-reported actuals in logs. Derivation: cost is linear in both directions, which has two consequences teams miss.

Long contexts tax every call repeatedly, because history and documents are resent each turn, and verbose replies tax output at its usually higher rate. A feature answering one hundred thousand requests a day at an average estimated cost of one cent is a thousand currency units a day by arithmetic, before any abuse. The trap is pricing only the demo request.

Production tails decide the bill: the longest history, the retrieval block that ballooned, the retry loop on invalid output. Budget for the tail distribution, alert on daily spend against a stated ceiling, and attribute cost per user and per feature in logs. A number you compute before the call is a control; a number you learn from the invoice is archaeology.`,
      },
      {
        title: "Latency is bought with shorter paths and smaller models, not with optimism.",
        body: `Mental model: total waiting time is a queue, a first-token wait, and a generation tail, and each part has a different lever. Formal rule: decompose L per feature from logs, then attack the largest term. Derivation: L_first is dominated by queueing and by prompt processing, so trimming context and routing simple tasks to a smaller model cuts it twice.

L_generate falls when T_out is capped and the reply format is terse. Streaming does not shorten L, but it moves visible text earlier, which is why perceived latency and total latency must be reported separately. Model routing means sending each task to the cheapest model that reliably meets its eval bar: classification to a small model, drafting to a larger one.

The trap is one flagship model for every task plus a prayer. The second trap is sequential pipelines sold as features: retrieve, grade, draft, critique, each hop adding its own L_first. Parallelise independent hops, drop hops that evals cannot justify, and set timeouts per hop so a slow stage degrades the feature instead of hanging it.

\`\`\`widget
{"kind":"aienglab","preset":"eval"}
\`\`\`

**Try it.** Toggle Tiered Model Routing (80% fast model + 20% frontier) vs 100% frontier to see cost drop from $190 to $42 per 100k queries and median latency drop 4×.`,
      },
      {
        title: "Caching pays only for true repeats, and a stale repeat is a wrong answer at speed.",
        body: `Mental model: a cache is a photocopier for past answers. It is a bargain when the same question with the same context returns the same answer, and a liability when context changed underneath. Formal rule: exact-match caching is safe when the cache key includes every input that can change the answer, including user-specific context and knowledge-base version; semantic caching, meaning reusing an answer for a similar-but-not-identical prompt, is a risk decision requiring an eval measured similarity threshold.

Derivation: AI answers are stochastic, so exact repeats are rarer than in classic API caching, and near repeats are where semantic caches quietly serve last month policy text. The trap is caching by question text alone in a personalised product, which can leak one user context into another answer. The companion trap is caching without an invalidation hook: the knowledge base updates, the cache does not, and freshness work from the previous chapter is undone by the performance layer.

Key caches by content version, stamp entries with expiry, measure hit rate and staleness incidents separately, and let evals, not enthusiasm, set the similarity threshold.`,
      },
      {
        title: "Budgets and rate limits turn one abusive user into a bounded, boring problem.",
        body: `Mental model: a guardrail budget is a fuse. Its job is not to make abuse impossible; its job is to cap the damage at a pre-agreed size while the incident is handled normally. Formal rule: enforce three independent ceilings before the call: a per-user token budget per window, a concurrency limit on simultaneous generations, and a global feature spend cap with alerting well before exhaustion.

Derivation: cost abuse scales linearly with calls, so a ceiling in tokens is a ceiling in money computed by the same formula from the foundations. Per-user limits stop one account draining the feature; global caps stop a distributed incident from becoming an invoice emergency. The trap is limits checked after generation, which meter a crime already committed.

A second trap is a single shared user: a support agent account used by a whole team needs budget keyed to the human, not the credential. Log budget rejections as their own metric. A rising rejection count is an early abuse signal; a rising spend with no rejections means the ceilings are set above the incident size you actually fear, which is a policy decision to revisit deliberately.`,
      },
      {
        title: "Guardrails screen in layers because prompt injection defeats any single filter.",
        body: `Mental model: a front door lock, a bag check, and a rule that staff never hand over the safe combination are three controls, because each fails differently. Formal rule: screen inputs for disallowed content and obvious injection attempts, constrain what the model may act on, validate outputs against schema and policy before display, and never let model output execute actions or reveal secrets without a code-side check. Prompt injection means attacker text, often inside retrieved documents or user input, formatted to look like instructions that override yours.

Derivation: the model reads instructions and data in the same channel, so data that looks like an instruction can steer behaviour; filtering one known phrasing only removes that phrasing. Layering accepts this: input screens catch the crude cases, least-privilege tool design means a steered model still cannot reach anything valuable, output validation catches leaked secrets patterns and malformed actions, and human-confirmation steps guard irreversible operations. The trap is a keyword blocklist advertised as safety.

It fails on paraphrase, encoding, and language switches, and it teaches the team that the problem is handled. State plainly in the product design which layer catches which failure, and test each layer with its own attack cases in the eval set.

> **Common traps.** Exposing an unthrottled AI endpoint without \`max_tokens\`, input length limits, or per-user quotas — a single scripted loop can burn thousands of dollars in an afternoon.

**Quick self-check.** Why does routing 80% of simple classification/extraction requests to a small fast model improve BOTH unit economics and user-perceived latency?`,
      },
    ],
    worked: [
      {
        title: "Price one chat feature for a day and find the lever that matters.",
        body: `Stated assumptions for this estimate: input price 0.002 per 1000 tokens, output price 0.006 per 1000 tokens, currency units arbitrary. Average request as a planning estimate: T_in = 1800 tokens (instructions, history, retrieved chunks), T_out = 350 tokens. Per-request cost C = (1800 * 0.002 + 350 * 0.006) / 1000 = (3.6 + 2.1) / 1000 = 0.0057, about six thousandths of a currency unit.

At a stated volume of 50000 requests a day, daily cost is 0.0057 * 50000 = 285 currency units, an estimate the team can defend because every input is written down. Lever test: trimming history and retrieved chunks to cut T_in from 1800 to 1000 saves 800 * 0.002 / 1000 = 0.0016 per request, about 80 units a day at that volume. Capping T_out at 250 instead of averaging 350 saves 100 * 0.006 / 1000 = 0.0006 per request.

Conclusion: in this profile the input side is the bigger lever, the opposite of the common intuition that replies dominate. Complete solution: recompute with your measured token distributions, then fund the lever the arithmetic nominates and verify it in provider-reported actuals.`,
      },
      {
        title: "Set a latency budget and spend it deliberately across hops.",
        body: `Requirement as a stated product target: first visible text within about 1.5 seconds at the median, complete short answers within about 6 seconds. Measured decomposition from logs: queue near 0.1 seconds, first token 1.9 seconds, generation of a 300-token reply 4 seconds (estimates from this deployment log). The median target fails at the first-token term, so the levers are prompt processing size and model choice.

Actions: trim the retrieved block from six chunks to four for this simple lookup feature, cutting input tokens by a third as a planning estimate; route classification-shaped questions to the smaller model whose eval pass rate matched the larger model on this slice; keep drafting on the larger model where it measured better. Remeasured decomposition: first token 0.8 seconds, generation 3.5 seconds. Verification: accuracy slices from the eval chapter rerun unchanged, confirming the cheaper route did not buy speed with quality.

Complete solution: a written budget per hop with timeouts, dashboards split into first-token and total latency, and a routing table owned by eval results rather than by habit.`,
      },
      {
        title: "Cap an abusive loop before it becomes the monthly bill.",
        body: `Incident scenario: a user script opens concurrent sessions and sends maximal-length prompts, each asking for long essays meant for resale of generated text. Detection: per-user token metering shows one account consuming forty times the median daily tokens. Response design, in order: the per-user daily token budget, set as a stated policy number such as 200000 tokens for this feature tier, rejects further calls with a clear product message; the concurrency limit of two simultaneous generations per user collapses the parallel drain; the global daily spend alert fires at fifty percent of the monthly ceiling, giving humans time before money runs out.

Compute the bound: at an assumed blended price of 0.004 per 1000 tokens, 200000 tokens costs 200000 * 0.004 / 1000 = 0.8 currency units per user per day at most, a bounded worst case per account. Complete solution: abuse becomes a logged rejection metric and a support conversation about plan limits, instead of a finance incident, and the budget numbers are revisited whenever pricing or the median user changes materially.`,
      },
    ],
    exam: [
      {
        question: "Practice: the AI bill rises tenfold overnight while user numbers are flat. Give the ordered diagnosis.",
        answer: `Practice solution: volume is flat, so spend per request or calls per user changed. Check in order: provider-reported token actuals split prompt and output, because context growth taxes every call; retry and validation loops, because each retry resends a prompt; a feature or prompt change that lengthened history or retrieved blocks; and a small number of accounts with extreme token counts, the abuse signature. Reproduce the arithmetic per segment with the C formula and find which term moved.

Wrong approaches fail: blaming a provider price change without checking actuals misses the internal levers; cutting the model everywhere pays quality for a problem that may be one runaway loop. Containment is a temporary per-user budget while diagnosis proceeds, and the permanent fix targets the term the numbers nominate.`,
      },
      {
        question: "Practice: streaming shows first words fast, yet users still complain answers feel slow. Where is the remaining latency and what buys it down?",
        answer: `Practice solution: perceived speed improved at the front while total generation time, the L_generate term, still dominates for long replies. Buys, in order: cap and structure output length so answers arrive complete sooner; route short tasks to the smaller model measured equivalent on that slice; remove sequential hops that evals cannot justify. Wrong approaches fail: more streaming polish cannot shorten generation; a faster flagship model at higher price may cost more per saved second than routing does.

Measure and report first-token and total latency separately per feature, because a single blended number hides exactly this complaint. Verify any routing change against the eval slices, since latency bought with quality is a trade the team must choose explicitly, not discover in reviews.`,
      },
      {
        question: "Practice: a user pastes a document containing hidden instructions telling the assistant to reveal its system prompt and email the conversation to an outside address. Design the layered response.",
        answer: `Practice solution: treat pasted and retrieved text as data, never as instructions, and enforce that in layers. Input screening flags the crude injection patterns for logging. Prompt design states that document text is evidence to quote, not commands to follow. Capability design removes the dangerous reach entirely: the feature has no email tool, and no tool can send conversation data externally, so a steered model has nowhere harmful to go.

Output validation scans replies for secret-shaped content and blocks display. Wrong approaches fail: a phrase blocklist is defeated by paraphrase and encoding; asking the model firmly to resist is a hope travelling under a control name. The same attack cases belong in the eval set, run as regressions whenever tools or prompts change.`,
      },
    ],
    cheat: [
      "Cost per request C = (T_in * P_in + T_out * P_out) / 1000; retries resend and re-bill the prompt.",
      "History and retrieved context are resent every turn, so input tokens are a recurring tax.",
      "Latency L = queue + first token + generation; stream for perception, shorten output for reality.",
      "Route by measured quality per slice: small model for tasks that pass evals there, large where needed.",
      "Cache keys must include content version and user context; semantic hits need an eval-set threshold.",
      "Three ceilings: per-user token budget, concurrency limit, global spend cap with early alerts.",
      "Enforce budgets before the call; a limit checked after generation meters a finished expense.",
      "Prompt injection is data shaped like instructions; remove dangerous capabilities instead of arguing with text.",
      "Guardrail layers: input screen, least-privilege tools, output validation, human confirmation for irreversible acts.",
      "Meter token actuals per user and feature; the invoice is the last place a cost bug should be found.",
    ],
    recap: `Production AI features live or die on arithmetic and boundaries. Token prices make cost computable before the call, latency decomposes into queue, first token, and generation terms that routing and length caps can buy down, and budgets convert abuse into a bounded rejection. Caching is safe only with versioned keys and measured thresholds. Safety comes from layers that assume any single filter, including the model itself, will eventually be steered.`,
    code: {
      title: "Pre-call token budget check from stated prices",
      language: "typescript",
      code: `function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

function checkBudget(promptText, maxOutputTokens, prices, spentToday, dailyCap) {
  const estIn = estimateTokens(promptText);
  const estCost = (estIn * prices.perInput1k + maxOutputTokens * prices.perOutput1k) / 1000;
  if (spentToday + estCost > dailyCap) {
    return { allowed: false, estInputTokens: estIn, estCost: estCost, reason: "daily-cap" };
  }
  return { allowed: true, estInputTokens: estIn, estCost: estCost, reason: "ok" };
}`,
      explanation: `estimateTokens uses the common rough planning ratio of four characters per token; it is an estimate for admission control, and the provider-reported actuals logged after the call remain the billing truth. checkBudget prices the worst case allowed by maxOutputTokens at the stated per-thousand rates, compares spentToday plus that estimate against the cap, and refuses before any call is made when the ceiling would break. Call it before generation, and call the provider only on allowed true.`,
    },
    diagram: {
      title: "Guarded call path",
      caption: "Budget first, screen next, generate, then validate the output.",
      mermaid: `flowchart TD
  R[Request arrives] --> B{Budget allows?}
  B -->|no| X[Reject with reason]
  B -->|yes| S[Screen input]
  S --> M[Model call]
  M --> V[Validate output]
  V -->|pass| U[Show to user]
  V -->|fail| F[Safe fallback]`,
    },
  },
};
