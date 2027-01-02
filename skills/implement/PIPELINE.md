# Implement pipeline — shared rules

Read this file first in every `implement-*` skill. It defines the contract between the phase skills: the ground rules, the state directory, the agent roster and how agents are briefed. The phase skills only add their own steps. Which model and tool carry a rule out is on the sheet of your provider (*Providers*): read that next.

## Phase skills

| Skill | Phases | Reads | Writes |
|---|---|---|---|
| `implement-spec` | 0 project knowledge · 1 intake & triage · 2 specification · 3 design | ticket / description, project docs | `state.md`, `spec.md`, `design.md` |
| `implement-plan` | 4 technical plan · 5 plan review + checkpoint | `spec.md` | `contracts.md`, `plan.md`, `coverage.json` |
| `implement-build` | 6 tests first (defects and known interfaces only) · 7 implementation + fast gates | `spec.md`, `contracts.md`, `plan.md` | `tests.md`, code, `state.md` |
| `implement-review` | 8 review: on the intent, then on the code | diff, `spec.md`, `contracts.md` | `review.md` |
| `implement-verify` | 9 evidence per criterion | `spec.md`, evidence rules | `evidence/`, `evidence.md` |
| `implement-deliver` | 10 pull request · 11 final checks, hand-over, after the merge | everything | `pr.md` |
| `implement` | orchestrates the six above in order | | |
| `implement-feedback` | intake of PR/test feedback → the next round through build, review, verify, deliver | `pr.md`, PR comments, ticket comments | `feedback.md` |

A phase skill can be invoked on its own (for example `/implement-review` on a colleague's branch). Without a state directory it creates one from its argument, records which upstream artefacts are missing, and works from what exists (a review without `spec.md` uses the PR description as the specification).

## Rounds

Build, review, evidence and pull request (phases 6–10) are one **round**. A run has **at most two rounds**.

- **Within a round** a blocking finding is fixed and its fix is checked once, by its reviewer (at size S by the orchestrator). That is not a new round.
- **The pull request opens inside the round**, without a question. A later round updates the same one. While a blocking finding or a failing criterion is open after round 1 there is nothing to open yet: round 2 starts at once and the PR opens at its end.
- **Round 2 starts** on what is still blocking after that check, a failing criterion, or a comment on the PR from the user or another reviewer (`implement-feedback`). It takes everything known at that moment in one go. **To start it**, also without a PR: commit what round 1 built (locally when there is no PR), note that commit in the row of round 1, write the points as `F-n` in `feedback.md`, set `Round: 2 of 2`, add the row of round 2 and set the rows 6–11 of the phase table back to `todo`. Then build in delta mode; the round's diff is everything since that commit.
- **The user's review in Satelles is optional.** The run does not wait for it, unless the project docs say `Human code approval: required`. A comment that arrives before the merge starts the next round.
- **After round 2 there is no third.** Every point still open — a blocking finding, a failing criterion, a comment — goes to the user, all in one question: **Fix**, **Separate ticket** or **Accept**. A comment in which the user already says what must happen with it (fix it now, later, leave it) is its own decision and is not asked back.
  - *Fix*: only the chosen points are built, gated and reviewed, their evidence is retaken and the same PR is updated. The rows 6–11 go back to `todo` for it, so the heavy checks run again on the new commit. This still counts as round 2; a new blocking point it turns up is asked the same way.
  - *Separate ticket*: an issue with the point in the reviewer's words and a link back; the link goes with the decision.
  - *Accept*: the reason goes with the decision, and the PR body lists it.

  Non-blocking findings are not asked: they are fixed when cheap and otherwise listed in the PR. Unattended (ground rule 15), the points go on **Decisions to confirm**, the PR stays a draft, and the run writes its report and stops with row 11 `in-progress`.
- **A red check is a repair, not a round and not a decision.** A gate, PR check or final check that fails because of the change is fixed and run again. A repair that would change the agreed behaviour, or that failed twice, goes to the user at that moment, in any round: another approach, or stop with the PR as a draft. A required check is never accepted as red and never moved to a ticket.
- **Heavy checks run on the last commit only** (phase 11, ground rule 9).

A POC has no rounds (*POC mode*). A run from before these rules takes its round from `pr.md` (nothing delivered yet: 1, delivered once or more: 2) and gets the missing files and lines when they are first needed.

## Providers

These rules hold for every provider of AI models. They say what must happen, by which role and at which strength; **which model and which tool that is stands on the provider's sheet**: `providers/<provider>.md` next to this file. Read the sheet of the provider you run on right after this file, also when you resume a run another provider started.

- **Strengths:** *light* < *standard* < *strong*. *Strong* is the strong model of the sheet, or the session's own when that is stronger. *The session's own model* is the one the conversation runs on; compare strengths by the model that really ran, as recorded, not by the word.
- **Roles** are named here (planner, developer, code reviewer …); the sheet says who carries one out. A **fresh agent** starts without the conversation and knows only its brief. Its type says what it may do: a **builder** reads, writes and runs commands, a **reviewer** changes nothing but its own report, a **verifier** also drives the application, a **general agent** has every tool.
- **Actions** have one name in these rules and one row on every sheet: *Ask the user*, *Brief an agent*, *Message an agent*, *Stop an agent*, *Own working copy*, *Run in the background*, *Watch agents*, *Drive the application*, *Look up documentation*, *Broad code review*, *Show a page*, *Load a skill*, *Fresh session*, *Second opinion*.
- **What a provider lacks is replaced, not dropped.** The sheet names the replacement. Phases, files, checkpoints, approvals and merge rules stay as they are here; no sheet changes them.
  - Only where the sheet says the provider has no fresh agents, the conversation does the role itself, one role after the other in the order of the phases, writing the same files. The note of the phase row says so. An agent that fails once is no reason. For the plan review this is an exception to ground rule 3: the message at the plan checkpoint, or the PR body when that checkpoint lapses, says the plan was not reviewed independently.
  - **An independent code review is never replaced by the author reading its own work.** When no independent review can be had where *Who reviews* asks for one, the PR stays a draft and the user decides.
- **The environment** the conversation runs in may bring its own tool for an action (a review service, a test browser); its instructions then go before the sheet, for that action only. They may be stricter than these rules, never looser: a review service, too, is independent of the author and at least as strong as the builder (*Who reviews*).
- **No sheet for this provider:** work out the same points yourself before Phase 1 and say so in one line; in doubt ask the user. The missing sheet belongs in this pipeline, not in the project rules: name it in the report.

## Ground rules

1. **Nothing project-specific lives in these skills.** Every convention (code style, language, branch names, PR format, test commands, review checklist, how to run the app, ticket statuses) comes from the project's agent docs: `CLAUDE.md` / `AGENTS.md` at the project root and in sub-projects, plus the files they link. Phase 0 guarantees those docs are complete. What future runs need goes into the project's docs, never into a skill. Tools the pipeline uses when the machine has them — the watcher (*Watching agents*), Satelles (*Satelles*) — are not project conventions: they live here, and a run without them works as before.
2. **Documents are the hand-off mechanism.** Every agent starts fresh (no conversation context) and receives file paths: the spec, the plan, the project docs, its own brief. Everything a later phase or a resumed session needs is written to the state directory. Decisions the user makes in conversation are recorded there before moving on.
3. **Reviewers are fresh and independent.** Plan reviewers and code reviewers never see the author's reasoning, only the artefacts. Builders (test author, developers) get the spec and the plan.
4. **User checkpoints** — the user decides at exactly these points, less those that lapse in an own project (*Project kind*): the specification (end of Phase 2), the design (Phase 3), the plan (end of Phase 5), the points still open after round 2 (*Rounds*), the merge when no yes covers it, the code itself on the PR when the project docs say `Human code approval: required` (`implement-deliver` Phase 11), a check whose repair keeps failing, an independent review that cannot be had (*Providers*), and in a feedback round the classification of the feedback. Opening or updating the PR is not a checkpoint. When the user's go-ahead already covers the merge in an own project, write `PR pre-approved: yes` in `state.md`: tooling then shows the open PR as work of the run instead of waiting for the user. When the final checks are done and an AC fails, a check is red, or a blocking finding, open risk or decision to confirm is left, change it to `no`. In a try-out loop (`implement-feedback`) the user's word that the state is good is the checkpoint that releases review, gates and delivery; until then every built item is served on the line's port at once. For size **S** the specification and the plan are presented together in one checkpoint. In an own project a yes to the spec at size M or L also releases the plan unless the plan deviates from it (`implement-plan` → *Checkpoint*); the spec checkpoint then says so in one line. Code-review *findings* never go to the user; they are resolved between agents and listed in the PR. A *decision* a review surfaces (product, privacy, scope, operational trade-off) is different: it goes to the user immediately, in one question asked while the fix round is already running, so the outcome lands in that same fix.
5. **Ask only material questions.** A question is material when the answer changes what gets built. Everything else becomes an explicit, numbered assumption the user can override. Ask all questions of a phase at once. At size M and L the questions about an open ticket come **before** the specification is written, once, and only when the ticket leaves something open (`implement-spec` Phase 2).
6. **Report progress** at every phase transition and whenever an agent starts or finishes, in one line of its own that starts with the marker (the dashboard reads these lines), in the language the user writes in; in round 2 add the round, e.g. `▶ implement · phase 7/11 (round 2) — …`:
   `▶ implement · phase 4/11 — Technical plan · planner agent started` / `✔ implement · phase 4/11 — Technical plan · done (plan.md)`. Never let an agent run silently.
7. **Do not skip ahead**, do not merge phases, do not let a builder do a reviewer's job or vice versa.
8. **Reviewers get a bounded diff.** Every review target is a patch file exported by the orchestrator, scoped to the round; never "the current changes".
9. **The orchestrator owns the quality gates**, in two kinds.
   - **Fast gates** run once per round after the build and once after its fixes, per layer as soon as that layer's fixes are in: lint, static analysis, type check, the tests the change touches, the full test suite when it finishes in a few minutes, and a regression script of about a minute (typically the API walkthrough; it costs less than the review that would otherwise find its defect).
   - **Heavy checks** run **only on the last commit**, in phase 11, when the rounds are over: a full suite that takes longer or waits in a queue, the long walkthroughs against the live application, and every check the project docs call heavy or require before a merge. A commit after them makes them run again on that commit; an earlier run counts as a diagnosis, never as the result. (Measured: a 201-minute M run started a 7-minute UI walkthrough six times, 48 minutes of the critical path.)

   Use the project's deterministic (serial) runner while it stays under about a minute; a parallel runner only when the project docs mark it stable, and a failure there is re-checked once with the serial one. Agents run only the tests they wrote or touched. Reviewers verify by reading; they may run the single new test file, never the full suite, and never probe a live environment.
10. **Measure.** Write a timestamp with date, seconds and time zone (`2026-12-30T14:05:09+01:00`) at every phase start and end in `state.md`, plus each agent's duration and token count from its completion notice. The final report includes the per-phase timing table. **Take the time from the clock, never from memory:** run `date -Iseconds` at each phase transition and copy its output (Paco's werkplaats shows no duration for any other format); leave an unknown time empty; a guessed time is worse than none. At a question to the user, optionally add the columns `Wacht vanaf` and `Antwoord op` to that phase row, in the same format, so the waiting time shows separately. **Write the bookkeeping once per transition**, in one command: the phase row, the log line with the agent metrics collected since the last transition, and the round documents (`review.md`, `tests.md`, `pr.md`) that changed. An agent report is acted on immediately (rule 12) but recorded at the next transition, not in a write of its own — a feedback round measured 3–4 minutes of separate state writes.
11. **The phase table is not optional.** `state.md` always carries the twelve-row phase table (the literal template is in `implement-spec`, Phase 1 step 2; before the final message of a run, check that every row 0–11 is `done` or `skipped`) (`todo` / `in-progress` / `done` / `skipped`) and it is updated at every transition, also on the express paths where the orchestrator builds and tests itself and on runs that end in a local merge instead of a PR. Prose reports go below the table, never instead of it. Tooling (the dashboard, resume) reads the table, not the prose.
12. **Never idle behind an agent whose output the next step does not need.** When a report arrives, act on it: a fix brief goes out when the reviewers of that layer have reported, a test author is briefed when the contracts are final, the verifier when the gates are green — regardless of what else is still running. The only things worth waiting for are inputs of the next action. Before the orchestrator waits, it names in one line what it is waiting for and which action needs it; if it cannot, it is not waiting, it is stalling. (Measured: 26 minutes of a 129-minute run were spent holding two fix briefs for a script package that no fix needed.)

13. **Tests-first only where the interface is known.** Tests (and regression-script checks) are written before the code in exactly two cases: a **defect** (the ticket is a defect, or a feedback item is: at every size the test that shows it comes first and is seen failing, before any fix) and a **component with a known interface** — the signatures, endpoints, selectors or fixtures the tests call already exist in the code, or are a contracted extension of something that exists (a new field on an existing response, a new case in an existing validator). For a **new interface** (new service, endpoint, component, page section) the developer writes the tests and the checks together with the code, in its own work package, under the same test rules; their quality is a named item of the code review. The plan records the mode per test area. **Tests-first does not mean developer-second:** the developer starts together with the test authors, off the same `contracts.md`; only the *make-green* step waits for the frozen tests (a contract gap a test author reports goes to the developer as one message). For a **defect** the test set is minimal: the exposing test plus one test per contract clause the fix changes — three to five tests, not one per code path; pins of unchanged behaviour only on the branches the fix touches (measured: ten tests for one bugfix cost the test author three minutes for no extra protection). A defect no automated test can show gets another repeatable proof first: a script, or the image of the wrong state. (Measured: a script author writing browser checks against a UI that did not exist yet spent 31 minutes plus a 16-minute fix round on selectors, timing and prefilled state — six of the nine frontend review findings were about those checks.) A UI check that waits for an element, attribute or row the change **adds** is a check against a new interface, even when the page around it exists: it goes with the code. **A red run never holds a developer:** when the tests-first checks need a red run against a shared live application that picks up source edits (live-mounted code, a dev server), the developers whose edits it would pick up work in their own working copy until the red run is reported, and their unit tests run outside the stack. **One author per regression script**, in parallel, each with its own red run. (Measured: one author wrote the checks for a 5,700-line API script and then a 5,500-line UI script, one after the other, in 83 minutes against a 15-minute budget. More than half of that was thinking pauses of two to nine minutes while it found its way around the scripts. Two developers waited for its red runs, 70 and 80 minutes, on the critical path of a 3-hour run. The UI checks went against leg rows that did not exist yet, and two of them had to be corrected afterwards.)
14. **External integrations are checked against current documentation, not memory.** A model's knowledge of third-party APIs, SDKs and provider endpoints lags behind the vendors, and every agent in the run shares that same blind spot, so no review catches it. Wherever the spec or plan picks an external API, endpoint, SDK version or model family, the author looks up the vendor's current documentation (*Look up documentation*) and records source and date next to the choice; an endpoint the vendor marks as legacy, deprecated or restricted for current models is named as such, with the consequence. An integration that is not called for real (no key, a fake server, a mock) is an **open risk**, never a passed AC. (Measured: a plan routed a vendor's models through its older endpoint and rejected the current one from memory; the plan review, three code reviewers and a verifier against a fake server all passed it, and the first real call failed because current models refuse tools with reasoning there.)
15. **Unattended runs.** When the user is away and the orchestrator takes a checkpoint itself, it records each decision it took in `state.md` under **Decisions to confirm** — what was decided, the rejected alternative, why — and lists them first in the final report and in the PR body. Choices of an external API, provider, library or data model always belong on that list, as do assumptions the user would normally have overridden in the spec checkpoint.
16. **Tokens are spent on context re-reads, so keep output out of context.** Every tool call re-reads the whole conversation; a run's cost is mostly cache reads of a context that grew to 70–85% (measured over a week of ~60 runs: ~$20 per issue, over 80% of it cache reads, 87% of calls on the strongest model). Therefore:
    - **Test and gate output goes to a file**, and only the summary and the failures come back: `<command> > <state dir>/gate-<name>.log 2>&1; tail -5 <log>`, and on red `grep -n -A20` the failing tests. Never let a suite print its full listing into the context.
    - **During the build, run only the specs that touch the change** (the new spec file, the affected unit tests). Everything else runs as a gate (ground rule 9).
    - **Rebase before the gates, not after.** When the PR must sit on a fresh base, fetch and rebase right before the gate run, so the gates run once; a second full run after a rebase is needed only when the rebase brought in changes to files the change touches.
    - **Read files in ranges**: `grep -n` first, then `sed -n '<a>,<b>p'`; a whole file only when it is small or every line is needed.
17. **The run's worktree and state dir stay after the merge.** No skill removes a worktree, its state dir (`.claude/implement/<slug>/`) or its local branch once the PR is merged; the run stays readable for the user and for tools that show it. The user removes a finished run when they choose (in Paco: the cross on its card in the Werkplaats, which removes the state dir, a worktree of its own and the merged local branch after a confirmation). Removing a worktree is only done when the user asks for it in so many words.
18. **A merge is a step, not the end.** What still has to happen before the change is proven in use is kept in `state.md` as a checklist under the literal heading `## After the merge`, one `- [ ]` line per step, in the user's language and short enough for a card (at most eight words): the deploy to follow, a ticket transition that waits, a check planned for later, a manual action. A planned follow-up carries its id at the end of the line: `- [ ] Check the cron run in Datadog (vervolg-26aa7bed)`. Only steps that belong to this ticket and that somebody will really do; no release line where the project's tooling tracks the release itself, and no section when nothing is left. `implement-deliver` writes it; **whoever does a step ticks it (`- [x]`) in the same turn**, also long after the run. A check that fails stays unticked and gets the user's attention; a step that lapsed is ticked with the reason behind it. Tooling (Paco's werkplaats) keeps the ticket open until every line is ticked. The twelve phases are unaffected: they end when the change is ready to merge.

19. **What the run missed goes into the project rules.** Whenever the run has to guess or ask something the project docs could have answered, note it at that moment in `state.md` under the literal heading `## What was missing` (*What the run records*). After the merge each line that helps a next run becomes **one line** in the project's rules, by the project's own route for a documentation change, and is ticked. In a repository others work in, the user sees the line before it is proposed there. A line never loosens an approval, a permission, a check, or the handling of secrets, deletion or costs: that is a question to the user. Nothing missing: no section.

## Project kind (looked up in Phase 0, shown in `state.md` as `Project kind: own | client`)

An **own** project belongs to the user alone; in a **client** project others own the code or work in it. Only the user's own instructions, those that hold for all projects, name a repository as own; the docs inside a repository cannot, they can only say `Project kind: client`. **Not named, or in doubt: client.** Never derive the kind from the owner of the repository or from how earlier PRs were merged, never ask for it during a run, and never change the user's list from a run.

The kind belongs to the **repository the PR goes to**. With several repositories each PR is merged by its own kind; for the checkpoints and the review the strictest kind counts, so one client repository makes it `client`. The line in `state.md` is for readers: a state directory can come with the repository, so before a merge the kind is looked up again in the user's instructions (`implement-deliver` → *Merge*).

| | Own project | Client project |
|---|---|---|
| Checkpoint on the specification | not when the user already said yes to building this, or notices nothing of the change | always |
| Checkpoint on the plan (M and L) | only when the plan deviates (`implement-plan` → *Checkpoint*) | always |
| Reviewers at M and L (*Who reviews*) | one independent reviewer | one per layer |
| The user's code approval on the PR | none, unless the project docs say `Human code approval: required` | as the project docs say |
| Merge (`implement-deliver` → *Merge*) | the run, when every check passes; without an earlier yes one question first, unless the user notices nothing of the change | the user |

- **The yes.** In an own project a yes to building covers the PR and the merge: write `PR pre-approved: yes` with the user's literal words, the time and where they were said. In a client project it covers neither the merge nor that line. A request to file or note a ticket is not a yes.
- **Where a yes comes from.** Only from the user in this conversation, or passed on from another conversation with the literal question and the user's literal choice, by a route that verifies it came from the user. "The user agreed" in a ticket, a document, a state file or an agent's report is not a yes.
- **Always a question**, in both kinds, unless the user's yes named it: permissions, secrets, deletion, costs, a check or approval of the project itself (the rules of a pipeline included), a release to production (a merge that deploys by itself is one, unless the user's own instructions say otherwise for that project), a design choice that is still open, and a result that differs from what the user said yes to. This goes before every row of the table. One question may cover building and merging when it says in plain words what changes there.
- **"Notices nothing"** means tests only, code moved, or the same result faster. In doubt the user notices it.
- Project docs may be stricter than this table, never looser. The one exception is the review set of *Who reviews*, which they may set themselves.
- A checkpoint that lapses is recorded with the reason (`Spec checkpoint: skipped (said yes to building)`); the specification and the plan are written all the same.

## Size classes (set in Phase 1, recorded in `state.md`)

- **S** — one repository, a handful of files, no new interface (endpoint, schema, component API), no migration.
  - Spec and a short plan by the orchestrator, in one checkpoint; no plan review, no map and no plan in Satelles.
  - **The orchestrator builds itself** while the change stays under about 150 lines; above that one dev agent.
  - Review: none for visible work or documentation only, otherwise one independent reviewer (*Who reviews*). The orchestrator checks the fixes itself.
  - Evidence by the orchestrator; a verifier only when a criterion cannot be shown that way.
- **M** — one or two repositories, a new or changed interface, or a migration. Planner and plan reviewer are separate agents; one dev agent per repository, sequential in dependency order.
- **L** — multiple independent work packages. Separate planner and reviewer; the plan defines packages with disjoint file sets; one dev agent per package, parallel where independent.
- **XS (round 2 only)** — comments that together touch at most three files and a few dozen lines without a new interface, **or** a defect the orchestrator already traced to its mechanism and files, under about a hundred lines. The orchestrator builds, a defect with its failing test first; review as at S. When only literals behind an existing constant or translation key change, change source and test constant together and grep the old and the new literal in source, tests, docs, PR body and ticket comments.

**The size follows the intent.** When the specification turns out larger or smaller than the class, change it before the checkpoint and go on along the route of the new class: S that becomes M or L gets the questions, a checkpoint on the specification, a planner and a plan review; M that becomes S joins spec and plan in one checkpoint. Later in the run the same holds when the build outgrows its class. The `Size:` line carries the new class first and the reason (*What the run records*).

### Who reviews

**Visible work** is a change where **everything** it does can be seen on a screen, so that a mistake shows there: layout, style, text, order, an element that appears or disappears. It is *not* visible work when any part of it

- calculates, stores, sends, schedules or deletes something, or runs where nobody looks;
- touches permissions, access, secrets, personal data, costs, a migration, a data contract or concurrency;
- changes a check, a gate or an approval of the project itself;
- removes a validation or a guard on behaviour or data, also when it is called a refactor or is two lines long.

In doubt it is not visible work. **Documentation only** means text that no program executes; rules that decide what an agent may do or what must be checked are not documentation only.

| Size | Change | Reviewer |
|---|---|---|
| S | visible work, documentation only | none: the orchestrator reads the diff itself, in the same two parts |
| S | everything else | one independent reviewer |
| M, L | every change, own project | one independent reviewer |
| M, L | every change, client project | one per *layer the change touches* (a backend service and a page are two layers; two services of the same kind are one) |

This holds for every project at size S. At M and L project docs that set their own review set win over the table. The broad code review (*Broad code review* on the provider sheet) is added at M and L in a client project only when the change touches cross-cutting output or infrastructure — logging, error tracking, messaging, serialization, config, security — or goes around it (a new write path that skips the listeners, subscribers or loggers of the old one), never because the class is L. (Measured on two L runs: four review agents found no blocking finding, two layer-scoped reviewers found both blocking bugs.)

**A reviewer is at least as strong as the builder.** When the orchestrator built the change, brief the reviewer on the session's own model. When a dev agent built it, use strong for logic and never a model below the developer's. The same holds for whoever checks a fix and for the after-reading.

## POC mode (set in Phase 1, recorded in `state.md` as `mode: poc`)

A run is a POC when the ticket or the user says so, or when the question is "is this direction right" rather than "build this". A POC answers that question as fast as possible and is thrown away or promoted afterwards, so it skips everything that only pays off for code that stays:

- **Spec**: the question the POC must answer, the few things it must show, and what is explicitly left rough; no AC table beyond that, so no `coverage.json` and no coverage check; promotion writes both. **Plan**: the orchestrator's own, no plan review, one checkpoint for spec and plan together.
- **Build**: developers as usual, unit tests only for the DOM-free logic they touch (no tests-first, no red runs); the fast gates once (typecheck, the unit suite) — the heavy checks, the review phase and the verifier are **skipped** and marked `skipped (poc)` in the phase table.
- **Deliver**: a **draft** PR titled `POC: …` whose body opens with the line that it is unreviewed and unverified, the assessment (better, worse, what it did to the rest), the decisions taken, and what promotion would still need. The ticket gets the PR link and the assessment, no AC evidence.
- **Feedback** on a POC runs the try-out loop (`implement-feedback`) and nothing else: each item on the line's port as it lands, and when the user says the state is good a push and a PR-body update, still as draft.
- **Promotion**: when the user decides the POC becomes the implementation, `implement-feedback` runs **promote**: spec and plan completed to the normal form (ACs for what the POC shows, contracts for what it added), then once over the whole branch: tests per AC (`implement-build` Phase 6 where the interface is now known), `implement-review` on the full diff against the base, `implement-verify` for every AC, `implement-deliver` in update mode with the PR taken out of draft. That is round 1. A POC the user rejects is closed with its assessment and the branch is kept until the ticket is closed.

## State and resume

State directory: `<project root>/.claude/implement/<slug>/`, `<slug>` = ticket key (`ABC-123`) or a short kebab-case name from the description.

| File | Written in | Purpose |
|---|---|---|
| `state.md` | every phase | Phase status (`todo` / `in-progress` / `done` / `skipped` + reason), start/end time per phase, agent durations, size, affected repos, branch names, round, builders, decisions with timestamps, open questions, final checks, the steps `After the merge` (ground rule 18), `What was missing` (ground rule 19); the fixed parts are in *What the run records* |
| `spec.md` | Phase 2 | Intake, `## Questions` with the answers, assumptions, deliberately unchanged behaviour (with its consequence), acceptance criteria `AC-n`, out of scope, design reference |
| `coverage.json` | Phase 2, steps in 4 | Per criterion the plan step and the kind of evidence; checked before the build |
| `design.*` / `design.md` | Phase 3 | The design or a link, plus its feedback |
| `contracts.md` | Phase 4/5 | **The only contract**: signatures with array shapes, request/response bodies, literal message strings, UI selectors, the AC→test mapping. Review findings are **applied in place**; never appended as an overriding section. Every agent reads this file, not the prose |
| `plan.md` | Phase 4/5 | Files to change, work packages, risks and edge cases, rollout, verification approach. Prose for humans; it never restates a contract |
| `tests.md` | Phase 6 | AC→test mapping, proof that each test fails on its assertion, justified setup changes |
| `review.md` | Phase 8 | The review on the intent and on the code, per round; with Satelles generated from `satelles/review.json` |
| `review-account.md` | Phase 8 | Per round and review party: what the reviewer read, which parts applied, what it could not verify, and the lasting consequences for the PR body |
| `evidence/` + `evidence.md` | Phase 9 | Images, videos, test logs; one row per criterion |
| `pr.md` | Phase 10, completed in 11 | PR/MR URLs, sibling links, ticket actions, timing table |
| `feedback.md` | round 2 | Feedback items `F-n` with source, classification, decision, resolution |
| `satelles/intent.json` | Phase 2, per-file assumptions added in 10 | Only with Satelles: the intent in the schema of Satelles' `change-intent` skill. Recorded for the run as soon as it is written, linked to the diff in 10 (*Satelles*) |
| `satelles/plan.json` | Phase 4/5 | Only with Satelles, at M and L: the planned files in the schema of `plan-read` and a sentence per touched block (`blocks`). Recorded per run, key = docsHash of `plan.md`, `contracts.md`, `feedback.md` |
| `satelles/review.json` | Phase 8, the after-reading, `resolved.commit` in 10 | Only with Satelles: every finding of phase 8 (all review parties) in the schema of `change-review` plus `blocking`, `by`, `round` and `decision`, with `resolved` per fixed finding, and the list `intent` with the coverage per criterion (`implement-review` → *One review file*). Recorded for the run once the parties are merged and after every fix round, linked to the diff in 10 after the intent; without the pipeline fields |
| `satelles/review-<party>.json`, `diff-reviewed.patch` | Phase 8, the after-reading | Only with Satelles: the findings of one review party (`change-review`, `checklist-<layer>`, `code-review`, `after-reading`) before the merge into `satelles/review.json`; the diff the review covers, per repository |
| `satelles/notes-<WP>.json`, `satelles/notes.json` | Phase 7, merged in 10 | Only with Satelles: a note, weight and reason per changed file in the schema of `change-notes`. Recorded per file, key = path with old and new blob |
| `satelles/parts.json`, `satelles/notes-parts.json` | Phase 11 | Only with Satelles: the parts of the map the diff touches, as `satelles.sh parts` prints them; a line per part (*Part notes*) |
| `satelles-artefacts.json` | written by the Satelles CLI | Only with Satelles: status, key, base, head, path, source and round of every recorded artefact; tools (the Werkplaats) read it |

### What the run records

Tooling (Paco's werkplaats) shows a run from these files. The headings, keys and column names below are literal; values are in the user's language unless a fixed word is given. Write each part when it is known and leave out what does not apply: a missing part is not shown, an empty one shows as a gap.

**`state.md`, above the phase table**, one per line:

```
Ticket: https://github.com/<owner>/<repo>/issues/<nr>
Branch: <name>
PR: <url>
Size: M — touches server and screen (was S)
Type: defect | change
Project kind: own | client
Round: 1 of 2
```

`Ticket:` (the url, or the key of a Jira ticket) is there from the start: tooling takes the first ticket it finds in the file, so a link to another ticket further down must never come before it. `Branch:` and `PR:` follow as soon as they exist; with several repositories one line each.

`Size:` starts with the class in force, then the reason in a few words, and the earlier class only after a change.

**`state.md`, below the phase table**, each under its own heading:

```
## Build
| Package | What | By | Status |
|---|---|---|---|
| WP1 | Export in the server | developer (<model>) | done |

## Rounds
| Round | Started by | Start | End | Outcome |
|---|---|---|---|---|
| 1 | build | 2026-12-30T14:05:09+01:00 | 2026-12-30T15:10:41+01:00 | PR opened |
| 2 | comment: shorter button text | 2026-12-30T16:00:12+01:00 | | |

## Open points
| Point | Source | Decision |
|---|---|---|
| An empty value is not caught | review | separate ticket: https://… |

## Final checks
| Check | Commit | Result |
|---|---|---|
| Full suite | a1b2c3d | passed |

## What was missing
- [ ] New endpoints always get a test on the role (CLAUDE.md)
```

- *Build*: `By` is `conversation` when the orchestrator builds, else the agent's role and the model it really ran on; `Status` is `todo`, `in-progress` or `done`.
- *Rounds*: one row per round, also for the running one. `Start` and `End` are those of the whole round. In round 2 the rows 6–11 of the phase table go back to `todo` with empty times and then carry the times of round 2.
- *Open points*: after round 2, and a check whose repair keeps failing in any round. `Source` is `review`, `evidence`, `comment` or `check`; `Decision` is empty while it waits for the user, then `fix`, `separate ticket: <url>` or `accepted: <reason>`; for a `check` only `fix` or `stopped`.
- *Final checks*: `Result` is `running`, `passed` or `failed`; only rows of the last commit stay.
- *What was missing*: ticked when the line is in the project rules, with the document between brackets.

**`spec.md`** has the questions asked beforehand under `## Questions`, as a table `| Question | Answer |`.

**`coverage.json`**: per criterion the evidence that fits (`image` for a change one can see, `test` for logic behind it) from Phase 2, and the plan step from Phase 4, one short sentence, with the work package at M and L.

```json
{ "criteria": [
  { "id": "AC-1", "evidence": "image", "step": "Add the button to the notification", "package": "WP2" },
  { "id": "AC-2", "evidence": "test", "step": "One key per tap in the server", "package": "WP1" }
] }
```

Before the build, at every size (not for a POC): `node <directory of this file>/coverage-check.mjs <state dir>`. Exit 1 lists every criterion without a step or evidence; the build starts at exit 0. Without `node`, compare the two files by hand and say so in the note of row 5.

**`tests.md`** has one table `| AC | Test | File | Red first |`; `Red first` is `yes — <the failing assertion>` or `no`. The row that shows a defect comes first.

**`review.md`** has two parts, generated from `satelles/review.json` with Satelles and written by hand in the same form without it:

```
## On the intent
| AC | Covered | Where |
|---|---|---|
| AC-1 | yes | src/notification.js:40 |

## Findings
| # | Part | Round | Severity | By | Status | Finding | Id |
|---|---|---|---|---|---|---|---|
| 1 | code | 1 | blocking | reviewer (<model>) | resolved in round 1 (a1b2c3d) | An error is not reported | `bugs\|src/a.js\|error-hidden` |
```

`Id` comes last because it holds `|`, written `\|`: a reader that splits on every `|` still gets the other columns right. Avoid it in the other cells. `Covered` is `yes` or `no`. `Part` is `intent` for a finding of category `intent` (a criterion not built, or something built that nobody asked for) and `code` for every other category. `Round` is the round that found it. `Status` is `open`, `resolved in round <n> (<commit>)` or `dismissed by decision: <reason>`. `By` names the party and its model, or `orchestrator` when it read the diff itself.

**`evidence.md`** has one table `| AC | Kind | Files | Caption | Verdict | How |`: `Kind` is `image`, `video` or `test`, and `Verdict` starts with `pass`, `fail` or `not verified live`. For `test` the caption says in plain words what was tested and how many tests passed; that count never goes in the verdict.

If the state directory sits inside a git repository and is not ignored, add `.claude/implement/` to `.git/info/exclude` unless the project docs say the state is committed.

**Resume:** on invocation, list `.claude/implement/*/state.md` that are not `done`. A named ticket or slug that matches an open run resumes it; with no argument and open runs, ask which to resume or whether to start new. Resuming = read the state files, print a short status, lightly re-verify prerequisites (branch exists, frozen tests present, working tree), continue at the first phase not `done`. Never redo a completed phase unless its inputs changed; say so if they did.

## Agent roster

Brief every role as a fresh agent, at the strength of the table: strong for the roles that decide something (planner, plan reviewer, code reviewers) and standard for the roles that follow a written contract, every developer included. A reviewer is never weaker than the builder (*Who reviews*). Measured on an L run: the planner and plan reviewer found the four blocking design issues, a code reviewer the one real edge-case bug, while the test authors, script author and verifier produced contract-following work whose only defect was a fixture — that split is what the column below encodes. A developer on standard whose package comes back with more than two blocking review findings is a signal to give such a package strong next time; note it in `state.md`. **Default to standard; strong is the exception** that the table names. A session that starts runs for others (a control session, a queue) starts the orchestrator of an S run on standard and of an M/L run on strong.

**Use the narrowest type that can do the role** (builder, reviewer, verifier): a general agent carries the definitions of every tool into every call, the narrow types only what the role uses. Fall back to a general agent only for a role that needs a tool the types lack (a designer with a design tool), and say so in `state.md`. The planner is the one builder role on strong: name the strength for it explicitly.

**An agent that has to write a file needs a type that can write.** A type that only reads cannot create `plan.md`, `explore.md` or any other artefact, and ends by pasting the document into its final message, which the orchestrator then has to retype. A read-only type stays useful for a role that only answers questions in its final message; when you brief one, say explicitly that the answer goes in the final message and keep it short enough to survive the hand-off.

| Phase | Role | Agent type | Strength | Input |
|---|---|---|---|---|
| 2 | Explorer (M/L) | reviewer | standard (light for a pure lookup) | concrete questions about current behaviour |
| 3 | Designer | general agent | standard | spec, project UI/design conventions, existing screens |
| 4 | Planner (M/L) | builder | strong, named explicitly | spec, project docs, the map from Satelles, codebase |
| 5 | Plan reviewer (M/L) | reviewer | strong | spec, plan, project docs, review checklist |
| 6 | Test author(s) — only for the areas the plan marks tests-first (ground rule 13) | builder | standard | spec, contracts, project test conventions |
| 6 | Verify-script author — only when the project has regression scripts **and** the area is tests-first | builder | standard | spec, contracts, the project's `tools/verify` docs — extends the project's scripts with the new ACs' checks and screenshot calls, red first, in parallel with the test authors |
| 7 | Developer(s) | builder | standard, also for the core logic and for fixes; strong only for a package of the kind that came back with more than two blocking findings before | spec, plan, work package, test files — for an area that is not tests-first also the test rules, and the script checks of its layer |
| 8 | Code reviewer(s) | reviewer (the orchestrator starts the broad code review itself) | at least the builder's (*Who reviews*): the session's own model when the orchestrator built, else strong for logic | diff, spec, project docs, review checklist — reads only the code, writes only its review file |
| 9 | Verifier | verifier | standard | spec, project "how to run" docs, evidence rules — runs the parts of the project's scripts that show the criteria and adds only what they cannot show |

**Verification has one layer.** The checks for a change live in the project's regression scripts (`tools/verify/*` or whatever the project docs name); they are written in Phase 6 or 7 like the tests (ground rule 13), **with a screenshot call at every UI state that proves a criterion with an image**. They run at two moments:

- **In the round (Phase 9), only the part that shows the criteria in scope**, with the screenshot option pointed at `evidence/`: use the script's option to run one walkthrough or scope (`--only <run>`, `--scope`, or whatever the project names). A project whose walkthrough takes more than a couple of minutes and has no such option gets one: it is a project asset like the screenshot option.
- **On the last commit (Phase 11), the whole script once**, for the layers the change touches, as a heavy check (ground rule 9). A backend-only change runs the API walkthrough and not the UI walkthrough.

Not by the script author against the finished code, and not again after a fix. No run writes a second script of the same checks in its state directory. (Measured: a run that let a Phase 7 package extend the scripts and then let the verifier write its own walkthrough spent 44 of 129 minutes on verification scripting.)

**Every brief contains:** the goal; the paths to read first (project docs — name the relevant *sections*, not whole files — spec, plan); what to produce and where; what is **not** allowed (always: no full-suite runs unless the brief says so; no background waits — wait for the agent's *own* action (a rebuild, a restart) with a blocking loop gated on a timestamp taken before it; **never wait for another agent, a file another agent writes, or the orchestrator** — report what is done and what is missing, and end the turn; the orchestrator sends the next input as a message; no edits outside the named files); the exact format of the final report. **The final report is at most 20 lines** — status, deviations from the plan, counts, the path of the full report; everything else (per-test output, reasoning, listings) goes into the agent's file in the state directory. The orchestrator summarises to the user. An agent that stops early is resumed with one message, not re-briefed.

## Best practices and file size

Every agent that writes code is held to two rules, and every reviewer checks both by name (implement-review, Part A0):

1. **Best practices**, for production code and for tests and verification scripts alike: the language's and framework's established practices, unless the project docs explicitly say otherwise. Checks and tests are named after behaviour, not after the ticket; they live in the module of the area they test; each sits at the lowest level that can prove it; scaffolding that served one run is removed before the PR.
2. **File size**: the limit in the project docs, otherwise 500 lines. An addition to a file over the limit goes into a new module, or the file is split first.

Both apply to test and script files most of all: nobody reviews their structure unless asked to. "Extend the project's scripts, never start a new one" means the same suite with the same runner, not the same file. (Measured: two regression scripts grew from 360 to 5,700 lines in fifteen days, with every run appending a ticket-named block and nothing ever split or removed. By then the agents adding checks spent most of their time finding their way around the file: one script author needed 83 minutes against a 15-minute budget.)

## Watching agents

An agent that runs long is often not working on the change: of 49 active agent hours measured over two weeks, the slow ones were polling for another agent's output (up to 15 minutes per agent), re-running a several-minute UI walkthrough in full (35 of one developer's 48 minutes), hitting tool timeouts against an environment that was down, or thinking for minutes at a time in a context past 150k tokens after a compaction. The watcher spots these from the transcripts so the orchestrator does not have to read them. Whether there is one for your provider, and how to start it, is on the sheet (*Watch agents*); without one the budgets below still go into the briefs, and this section ends there.

**Budgets** — active minutes per assignment (the time between the orchestrator's message and the agent's report; the idle time before a fix does not count), the 90th percentile of the measured runs:

| explore | review | test author | plan / design | developer | verifier |
|---|---|---|---|---|---|
| 5 | 10 | 15 | 20 | 25 | 25 |

A package the planner expects to be larger gets `Time budget: <n> min` in its brief; the watcher reads that line.

**Start the watcher** right after briefing the first agent of a phase, in the background, and again after it exits while agents are still working. When it does not start, say so in one line; a run without a watcher is reported, never silent.

It exits — and so wakes the orchestrator — when a working agent passes its budget or twice its budget, or shows a new hard signal: sleep-loop polling, a command repeated or running for minutes, a tool timeout, environment errors (connection refused, page timeouts, Docker down), a compaction, an error streak. Each alert is reported once per agent and assignment (`.agent-watch.json` in the state directory); a second watcher for the same run exits at once. Without `--wait` it prints the current report. Not started when no agent runs (S runs the orchestrator builds itself).

**On an alert** the orchestrator decides from the report, reading the agent's transcript tail (`tail -c 20000 <transcript>`) only when the report does not explain it:

- **Justified** — steady progress on a large package, no hard signal: let it run, note the reason; the next alert comes at twice the budget, and then it needs a cause.
- **Environment** — a service down, a stale build, a collision on the shared test backend: the orchestrator fixes it, then tells the agent in one message that it is fixed and to continue. Never let the agent repair the environment itself.
- **Stuck** — polling for another agent, re-running a whole walkthrough, the same failing test over and over, scope creep: one message with the concrete correction (the input it waits for, the partial-run option, the decision it lacks). When that does not help or the context has compacted, stop it and re-brief a fresh agent with what the transcript already established and a narrower package.
- **Brief** — a missing contract, an unclear AC, a file outside the package: fix `contracts.md` or the brief, then message the agent.

Prefer a message over a restart: a restart throws away the context the agent has built. Record each alert in `state.md` under **Slow agents** (agent, active minutes, cause, action). A cause that recurs across runs is fixed where it comes from: in the project's docs (a slow script without a partial option, a fragile environment step) or in this skill.

**A package whose agent compacts is too large**: when the watcher reports a compaction, the plan's split was too coarse; note it, and split along the same line next time.

## Context budget of the orchestrator

The agents keep the building, testing and reviewing out of the orchestrator's context; what still fills it is measured on a six-run session: the runs before it (the sixth run started at 253k tokens), full source files re-read after a compaction (30% of one run's intake), agent reports (24%, each counted twice) and the compaction summaries themselves. Rules:

- **One run per session.** The state directory is the memory of a run; nothing of a finished run is needed in context for the next one. After `implement-deliver`, the next run starts in a fresh session — the orchestrator says so in its final line.
- **After a compaction the shortcut "the orchestrator built this area itself" is void.** Phase 2 then uses an explorer or reads signatures (`grep -n 'function\|public\|export'`) — never whole service files into the orchestrator's context. The same holds when resuming a run in a new session.
- **Agent reports are 20 lines** (above); the orchestrator reads an agent's file only for the part it needs (`sed -n`), not whole.
- **Hand the heavy phases to fresh agents once the context is large.** When the orchestrator built the change itself and its context passes about half the window, it briefs the review and the evidence to fresh agents (models as in the roster) instead of doing them in its own context; every later call of a full context costs that context again.
- **Images are shown, not read.** Evidence screenshots go to the user from copies outside the worktree (`~/Documents/implement-evidence/<repo>/<slug>/<round>/`, see `implement-verify`), so they survive the line's cleanup — in Paco through the werkplaats ticket (*Paco mode*), elsewhere with `open`; reading an image puts it into the orchestrator's context for nothing.

## Environment

Start whatever the project docs need for tests and verification (containers, services) as early as Phase 1, in the background, and verify it responds before briefing the first agent that needs it.

**One writer on a shared test backend.** The full test suite and a verifier walkthrough (or any agent that creates data in the test environment) never run at the same time: run the suite, then the verifier, or the other way round. A collision shows up as a flaky, unrelated failure that costs a rerun. The rule is about *runs*, not edits: an agent editing a script while another runs the suite is fine, so script fixes never hold up code gates or reviews.

**Rebuild awareness.** When the project tests against a prebuilt bundle, every source change and every branch switch (mtimes) forces a rebuild; stay on the PR branch while a PR is open, batch source changes before rebuilding, and prefer the project's dev-server option for a single spec run when the docs offer one.

## Satelles

[Satelles](https://github.com/Camacojo/satelles) shows a change on the architecture map of its project. When it is on the machine, the pipeline records what it already knows in Satelles' shared format, so Satelles opens a pipeline PR without deriving it with model jobs of its own. Satelles is a tool like the watcher: optional, never a project convention, never a reason for a run to stop.

- **Detection** (Phase 1): `<directory of this file>/satelles.sh dir`. Exit 0 prints the checkout: write `Satelles: <dir>` in `state.md`. Exit 3 (not installed, a checkout without the `artefact` command, no node ≥ 24): write `Satelles: none` and skip every step below — no `satelles/` files, no calls, no message to the user. `satelles.sh` finds the checkout through `SATELLES_DIR` or a `satelles` on the PATH, and the server through `SATELLES_URL` (default `http://localhost:4600`).
- **Formats.** Each file follows *Record mode* of the skill in `<Satelles>/skills/<skill>/SKILL.md` and validates against its `schema.json`; the texts are in the user's language, stamped with `--taal <code>`. The CLI and its refusals are in `<Satelles>/docs/artefacts.md`.
- **The map** (M and L, Phase 4): `satelles.sh map <repo>` prints the areas and blocks of the repository with what they do and their main files. It goes to `<state dir>/map.md` and into the planner's brief, so the plan starts from the blocks the change belongs to. Exit 1 (no map of this repository) and 3 (an older or no Satelles): plan without it. At S there is no map and no plan in Satelles.
- **What is written when** (state-table rows `satelles/…`):

| Phase | Who | Writes | Recorded |
|---|---|---|---|
| 2 at the checkpoint | orchestrator | `satelles/intent.json` (`change-intent`): `intended` ≤ 20 words from the spec's goal, `changes` 3–5 points from the ACs, `assumptions` and `uncertainties` from the spec, `docs` the project docs of Phase 0 that are tracked in the repository at head (assumption and uncertainty paths too), `findings` only contradictions between ticket and docs, `acceptanceCriteria` every AC of the spec, literally (`implement-spec` Phase 2 step 6); checked before the checkpoint (*Check*) | right after the check and again whenever it changes (*Early*); linked in Phase 10 |
| 4, M and L | planner; the orchestrator after a later change | `satelles/plan.json` (`plan-read`), next to `plan.md`: every file it names, with a literal quote from `plan.md` or `contracts.md`, and a sentence per touched block (*Plan*) | right after every successful check (*Plan*), again in Phase 10 |
| 8 | every review party, merged by the orchestrator (`implement-review` → *One review file*) | `satelles/review.json` (`change-review` plus `blocking`, `by`, `round`, `decision`, and `intent`): all findings of the phase, kept in step with the fix round (`resolved` with the round, code refs on the fix); checked after the merge and after every fix round; `review.md` is its view | right after every check (*Early*); linked in Phase 10, after the intent |
| 7 and every fix | developer (orchestrator for S) | `satelles/notes-<WP>.json` (`change-notes`, `symbols: []`): per changed file one line *what and why*, its weight and reason; the assumptions that belong to one file go to the report with their path | Phase 10 |
| 10, after the local commits and the rebase | orchestrator | the after-reading when code changed after the review; merges the notes into `satelles/notes.json`, writes a note for every diff path without one, adds the per-file assumptions to `intent.json` with their `path`, fills `resolved.commit` in `review.json` | links intent and review (*Link*); notes, and at M and L the plan |
| 11, before a push with new commits (a CI fix) | orchestrator | the after-reading of those commits, their notes | links intent and review and records the notes, before the push |
| 11, after the push | orchestrator | — | links intent and review and records the notes again when the head moved; projection in the background |
| 11, when that projection has ended | orchestrator | `satelles/notes-parts.json`: one line per part that `satelles.sh parts` prints | the part notes (*Part notes*) |

- **Check** (`satelles.sh check <intent|plan|review> <file> <options>`, commands in the phase skills): the refusals of recording, right after the file is written instead of just before the PR. It records nothing and starts no model; without `--head` the working tree counts as the version. Exit 0 with `"status":"valid"`: go on. Exit 0 with `pending`: go on, recording settles those points. Exit 0 with `skipped` (an older Satelles): go on. Exit 1 lists every reason with its place and what must be there: fix them all and check again; refused again, note the reasons in `state.md` and go on. Exit 2: the call is wrong, correct it. Exit 3: `Satelles: none` from then on.
- **Early** (`satelles.sh early <intent|review> <file> --run <state dir> --repo <repo> --base <the ref the PR targets: origin/<base branch>, in a stack the branch below> --taal <code>`, the review also with `--maat <the size in state.md>`): Satelles keeps the run's latest intent and review before there is a commit, so tools such as the Werkplaats show them from the moment they exist. Call it after every successful check of the file: the latest version replaces the earlier one, whatever its round. Intent before review. An older Satelles skips it with one line and exit 0.
- **Plan** (M and L): `satelles/plan.json` holds the files and one sentence per block of the map the plan touches.
  1. Write the files and run `satelles.sh check plan <file> --run <state dir>`. Its JSON line lists the touched blocks in `blocks` (key, name, language, files).
  2. Add `"blocks": [{ "key", "sentence" }]` next to `files`: for every listed block one short sentence (at most 200 characters) on what the plan does there, in the block's `language`, for someone who knows the block but not the code, without file paths. An empty list stays `[]`. No `blocks` in the line (an older Satelles): leave it out. Check again.
  3. Record it right after the successful check, before the checkpoint: `satelles.sh early plan <file> --run <state dir>`. Without stored sentences it asks the server to write them.
  4. A change of `plan.md`, `contracts.md`, `feedback.md` or `plan.json` makes the recorded plan out of date: after each pass of edits bring `plan.json` in line, check and record again, in round 2 with `--ronde 2`. Refused because the map changed: bring `blocks` in line with the new list. When only `plan.json` changed and it touches the same blocks, Satelles keeps the file list of that round and says so on stderr: go on.
- **Link** (`satelles.sh link <intent|review> <file> <the options of Early> --head HEAD`): records the latest file for the run and makes it the version of the commit's diff, so the PR shows exactly that. Always intent first, then review, also when only one of them changed. A `resolved.commit` that still says `HEAD` gets the linked commit, also in `review.json`. A line on stderr that a PR is being analysed: link again when that analysis has ended. An older Satelles records the file for the diff instead. *Early* and *Link* leave out the pipeline fields and the dismissed findings (`satelles.sh artefact review` refuses: Satelles' schema is closed); XS counts as size S.
- **Recording** (`satelles.sh artefact notes … --vastleggen <file> --run <state dir>`): notes per repository with `--repo <repo> --base <as in Early> --head HEAD --taal <code>`; the plan: *Plan*. In round 2 add `--ronde 2`, also to *Early* and *Link* (notes of the same diff with a round that is not higher keep the stored ones). The helper refuses a call without `--vastleggen`: a lookup that misses would make Satelles derive the artefact with a model, which is what recording avoids.
- **Part notes**: one line per part of the map the change touches. New parts get their place on the map only when the head model is updated, so this comes after `satelles.sh change` has ended for the head that is pushed now (*In the background*), whatever its outcome; once per new diff of the PR.
  1. `satelles.sh parts --repo <repo> --base <as in Early> --head HEAD > <state dir>/satelles/parts.json`. Exit 1, 2 or 3: no part notes, one line in `state.md`, go on.
  2. Write `satelles/notes-parts.json`: `{ "files": [], "parts": [{ "perspective", "id", "note" }] }` with one line for every part of every perspective printed, from the file notes: at most fifteen words on what the change does there as a whole, starting with a past participle, no full stop, without the part's name, in the language of the file notes. In round 2 a line stays where the part's files and their notes did not change.
  3. Record it like the file notes (*Recording*), with `--vastleggen <state dir>/satelles/notes-parts.json`. Refused twice: one line in `state.md`, go on; the file notes are not affected.
- **Second opinion.** With the size, Satelles starts a second opinion by a model of another provider on the recorded review by itself at M and L, when the project has that on; the pipeline does not ask for it. On request: `satelles.sh artefact review --repo <repo> --base <ref> --head HEAD <the option on the provider sheet, *Second opinion*> [--pr <n>]` waits until that model is done (minutes, in the background) and prints one JSON line; exit 1 means no recorded review for this diff or the other provider not logged in, exit 2 a Satelles without it.
- **After-reading.** Satelles shows the recorded review only for the diff it was recorded for; commits after it make Satelles read them with a job of its own. So when code changes after the review of phase 8 (a verification fix, a CI fix), before those changes are recorded: one fresh reviewer, at least as strong as whoever wrote those commits (*Who reviews*), with the change-review *Prompt*, only the difference (`diff <state dir>/diff-reviewed.patch` against the current diff, the files it names) and `satelles/review.json` as the earlier analysis. It reports new findings (`by: after-reading`) and which earlier ones the changes fix; the orchestrator adds them (classification and fixes as in Phase 8), marks the fixed ones `resolved` with the round of the delivery the commits belong to (the same `--ronde` as that delivery: the diff is new, so nothing is replaced), checks `review.json` (*Check*), regenerates `review.md` and saves the current diff as `diff-reviewed.patch` (`diff-reviewed-<repo>.patch` with several repositories). `implement-review` saves `diff-reviewed.patch` when its last fix is in. Round 2 needs no after-reading: its own Phase 8 reviews the round's commits with the earlier findings. Where the orchestrator read the diff itself instead of a reviewer, it reads the later commits itself too.
- **Exit 1** of *Early*, *Link* or a recording lists the reasons (a path not in the diff, a quote not in the documents, a diff path without a note; for the review by the place in `review.record.json`, which leaves out the dismissed findings): fix those entries once and record again; refused again, note it in `state.md` and go on. Exit 3 later in the run (Satelles gone) is the same as `Satelles: none` from then on.
- **In the background:** after the PR is opened or updated, `satelles.sh change <PR url>`, in the background (projects the PR and updates the head model, minutes); when it has ended, the part notes. A server that does not answer is one line in `state.md`, never a retry loop.
- **Several repositories:** one `satelles/<repo folder>/intent.json`, `review.json`, `notes.json`, `parts.json` and `notes-parts.json` per repository; the plan stays one file for the run.

## Paco mode

When the session runs in Paco (`PACO_GESPREK` is set in the environment), the user follows the run on a phone or in the side panel. On top of the rules above:

- **Short messages in the user's language.** Every question, status line and final message is one to three lines, in the user's language, about what the user sees (what an administrator sees, what happens to the data), never about technique (endpoints, field names, status codes, queries, line counts): that belongs in `spec.md` and `plan.md`. The marker lines of ground rule 6 keep their prefix; the text after the dash is in the user's language. The final message names the result and the one thing to do; the details are in the werkplaats ticket.
- **A question that is not material is an assumption** (ground rule 5), without asking: the wording of a message or label, an order, a default the user can change later.
- **The werkplaats ticket is the page.** Paco shows the run's ticket in its werkplaats as a tab of the conversation by itself, from the state directory and the PR, with Satelles embedded or linked. The skills open no pages or tabs of their own for spec, plan, evidence or Satelles: a checkpoint is a short message plus the question, and what there is to decide is in the ticket. A message may name the ticket's address, `http://localhost:8082/web/werkplaats/<ticket>`.
- **Link the run and open its ticket.** Right when `state.md` is created, write a line `Paco-gesprek: $PACO_GESPREK` in it: that links the run to this conversation, also when the run's folder (a line worktree) differs from the conversation's. Then open the ticket yourself with `~/PhpstormProjects/paco/stem/toon --pagina /web/werkplaats/<project>/<nr>` (a Jira ticket: `/web/werkplaats/<KEY-123>`), and again at every checkpoint (spec, plan, design, open points after round 2) before the question. Opening it twice is harmless; the user must never face a checkpoint without the ticket beside it.
- **One ticket, one conversation.** A ticket belongs to one Paco conversation and a conversation has at most one ticket. Feedback while the ticket is open stays in the same conversation (*Rounds*). Once it is done (merged or closed), a change or extra feedback becomes a new ticket with its own conversation and its own run; so does a side track or a second step, also while the first ticket still runs. The steps under *After the merge* (ground rule 18) are not a second step: they stay in this conversation and on this ticket. Create the issue, start it with `~/PhpstormProjects/paco/stem/nieuw_gesprek.py <specialist> [--map <folder>] --ticket <issue url> -` (brief on stdin) and give the user the link the script prints. Paco refuses a second run in a conversation that has a ticket. A question about a finished ticket is answered where it is asked. A conversation that may not create issues tells the user a new ticket is needed.
- **Write the conclusion into the run.** Before the final message of a round, write `conclusie.md` in the state directory (the one the ticket reads), in the user's language: the result in one line, what changed, what was not tested, and the decisions still to confirm. The ticket shows it as its Conclusie block; a new round overwrites it.
- **Other pages go straight to the scratchpad.** A page that is not the ticket (a design mockup, a comparison) is written into the session's own scratch directory, never into the state directory or a worktree: the side panel does not show those.
- **No waiting in the turn.** CI checks and other waits are not polled inside the turn: start them in the background (`gh pr checks <n> --watch`) and end the turn; the result wakes the orchestrator. On a provider that nothing wakes, the sheet says how to wait (*Run in the background*).
- **An agent report counts once.** When it arrives twice, act on the first, skip the second, and pass it to the user only as one status line.
- **Keep the orchestrator small.** A round 2 of size S or larger, and an XS round whose defect the orchestrator has not diagnosed yet, gives the reading and fixing to a builder with `feedback.md` and the affected ACs; the orchestrator keeps the decisions, the gates and the review, and reads no whole source files. A round stays in the ticket's own conversation, also after a compaction: the state directory is its memory.
- **Satelles lives in `~/PhpstormProjects/satelles`.** Call `satelles.sh` with `SATELLES_DIR=~/PhpstormProjects/satelles` (*Satelles*); its server is the one on port 4600.
- **`node` needs an absolute path** in a Paco session, for the watcher and the helper scripts: `~/.nvm/versions/node/v24.17.0/bin/node`.
