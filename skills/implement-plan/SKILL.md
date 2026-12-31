---
name: implement-plan
description: Phases 4–5 of the implement pipeline — a technical plan with interface contracts and an AC→test mapping (by the orchestrator for size S, by a planner agent for M/L), an independent plan review for M/L, the check that every criterion has a plan step and evidence, and the user's plan checkpoint. Usable standalone to get only a technical plan for an existing spec ("write a technical plan for <ticket>", or the same in the user's language). Triggers on "/implement-plan <slug>".
allowed-tools: Agent, AskUserQuestion, Read, Grep, Glob, Bash, Edit, Write, WebSearch, WebFetch
---

Read `PIPELINE.md` in the `implement` skill directory (`../implement/PIPELINE.md` relative to this skill's base directory) first, then the sheet of your provider it points to. Requires `spec.md`; standalone without one, write a minimal spec from the argument and say so. Writes `plan.md`, `contracts.md` and the steps in `coverage.json`.

## Phase 4 — Technical plan

**Size S:** the orchestrator writes a short `plan.md`: the steps, the files, the test per criterion, the assumptions and what stays unchanged, a few lines each. No `contracts.md` unless a separate developer builds, no map, nothing for Satelles. Then the coverage (below) and the checkpoint.

**Size M and L:** a planner agent. It reads the map of the application from Satelles first, when there is one (PIPELINE.md → *Satelles*, *The map*), and names in the design note which blocks the change belongs to. It writes **two** files, and the split is the point:

- **`contracts.md` — everything a test can be written against, and nothing else.** Signatures with array shapes, request/response bodies with status codes, every literal message string, database changes, UI element identifiers, configuration keys, fixtures, and the AC→test mapping. No prose, no rationale, no alternatives considered. This is the file every later agent reads; keep it short enough that ten agents can read it without thinking about cost.
- **`plan.md` — the prose for humans.** Files to change with reasons, work packages, risks and edge cases, rollout, verification approach. It points at `contracts.md` and never restates a contract.

A review finding that changes a contract is **applied in `contracts.md` in place**, with a one-line entry in `plan.md`'s changelog saying what changed and why. Never append an overriding section: a contract that lives in four layers, each overriding the last, forces every brief to explain which one wins; in practice most blocking plan defects come from exactly this.

At M and L `plan.md` **must** contain:

1. **Files to change** per repository, with reason and current line count. A file over the project's size limit (500 lines when the docs name none) gets no new block: the plan puts the addition in a new module, or adds a work package that splits the file first (PIPELINE.md → *Best practices and file size*).
2. A pointer to `contracts.md` and a **changelog** (empty at first) for contract changes made after the checkpoint.
3. A one-paragraph design note: the approach, and the alternatives rejected with the reason.
4. **Work packages** (M/L) with disjoint file sets and dependency order.
5. **Risks and edge cases** beyond the ACs and how they are handled.
6. **Rollout notes** — migrations, flags, configuration, cross-repository order, backwards compatibility.
7. **Verification approach** for Phase 9 — per criterion what is demonstrated, with the evidence kind of `coverage.json`, and how; which heavy checks Phase 11 runs; and where the verifier writes its output (a directory the test runner does not wipe).
8. **Test mode per test area** (PIPELINE.md ground rule 13), per regression script too: `tests-first` when the area is a defect or the interface the tests call already exists; `with the code` for a new interface, naming the work package that writes those tests and script checks. A UI check that waits for an element, attribute or row the change adds is a new interface.
9. **External integrations** (PIPELINE.md ground rule 14), when the change calls a third-party API, SDK or provider: per integration the endpoint or API generation chosen, the vendor's current recommendation, source URL and date of lookup and whether the run can call it for real. A choice that deviates from the vendor's recommendation (for example to share one adapter) states the cost for current models, not only the convenience.
10. **Assumptions and deliberately unchanged behaviour** — the spec's assumptions the plan relies on, the ones the plan adds itself, and the **Deliberately unchanged** items from `spec.md`, numbered, each with its consequence for the user in one plain sentence. An assumption is not a risk: it goes here, not under item 5.

Follow the project's architecture conventions; no patterns the codebase does not use unless the spec asks.

**Coverage** (every size): the author writes in `coverage.json` per criterion the plan step that builds it, one short sentence, with the work package at M and L.

**With `Satelles: <dir>` in `state.md`, at M and L** the planner also writes `satelles/plan.json` in the schema of Satelles' `plan-read` skill (PIPELINE.md → *Satelles*): one entry per file of item 1 and every file the plan says to leave alone, each with a quote copied literally from `plan.md` or `contracts.md` that names the file. Review findings that change the file list change this file too. Before the checkpoint the orchestrator runs `<implement dir>/satelles.sh check plan <state dir>/satelles/plan.json --run <state dir>` (outcomes: PIPELINE.md → *Satelles*, *Check*). At S this checkpoint also covers the spec, so the intent check of `implement-spec` Phase 2 step 6 comes here.

## Phase 5 — Plan review (M/L; skipped for S)

Brief a **fresh** reviewer with `spec.md`, `coverage.json`, `contracts.md`, the *work packages* and *risks* sections of `plan.md` (not the whole file), the project's architecture rules and review checklist. Its target is the contract, because that is what every later agent builds and tests against; it answers in writing, at most one page:

- Does the plan put new code or checks into a file over the size limit, or name tests and checks after the ticket instead of the behaviour? Blocking: every later agent builds on it.
- Test mode right per area (ground rule 13)? A tests-first check against an element, attribute or field the change adds is **blocking**: it sends a test author after a UI that does not exist.
- Every AC covered by a step in `coverage.json` that really builds it, with the evidence that fits, and mapped to a test? **Per mapped test: can this assertion fail?** Name every test whose assertion restates its own fixture, or whose mechanism lives in a different unit than the file it is mapped to.
- Contracts complete for the tests-first areas? Name every identifier a test author would have to invent, and every helper the contract *calls* but never defines.
- A rule of the architecture or the review checklist violated? Name the rule.
- An external integration (plan item 9) without a documentation source, or chosen against the vendor's current recommendation? The reviewer checks the vendor's documentation itself rather than trusting the plan or its own memory, and treats a legacy or restricted endpoint for the models the spec names as **blocking**.
- A missing edge case in the contract's own rules (precedence, ordering, empty and conflicting inputs), or a materially simpler approach?
- Per finding: **blocking** (a test would be written against something wrong or missing) or **non-blocking**.

**Resolution by cost, not by author.** Non-blocking findings and small blocking ones (a missing identifier, a wrong shape, an ordering rule) are applied by the **orchestrator** in `contracts.md` in place, in one edit pass, with one changelog line each in `plan.md`. Only a blocking finding that changes the approach (a different decomposition, a rule the planner has to redesign) resumes the planner with one message naming those findings. At most two passes; unresolved disagreements go to the user in the checkpoint. (Measured: a review of 19 findings, 2 blocking, cost 11 minutes of review and 11 minutes of planner fix round in sequence; the 17 non-blocking edits were one-liners.)

## Coverage check (every size, before the build)

`node <implement dir>/coverage-check.mjs <state dir>` (PIPELINE.md → *What the run records*; not for a POC). Exit 1 names each criterion without a plan step or evidence: complete the plan, not only the file, and check again. No build starts before it passes, also when a later change of the spec added a criterion.

## Checkpoint (also for S)

**In a client project: always.** **In an own project** (PIPELINE.md → *Project kind*) the checkpoint can lapse: at M and L when the user approved the spec, at every size when the checkpoint on the specification lapsed. Compare the plan first with what the user really said yes to: the approved spec, or, when the user never saw the spec, the literal words of the yes. The *always a question* list goes first. Ask only when at least one of these holds, and then only about that point:

- the plan changes behaviour the user would notice and that yes does not name, or leaves out or reinterprets an AC;
- it touches permissions, access or secrets, deletes or migrates data, sends something to others, or adds costs, a dependency or an external service, and what the user said yes to does not name that;
- the plan review ended in a disagreement, or the plan rests on a material question that is still open.

In doubt, ask. Otherwise do not ask: write `Plan checkpoint: skipped (no deviation)` with a timestamp in `state.md`, say in one line that the build starts and that the plan can be read, list the plan's assumptions (plan item 10) for the PR body, and do what follows an approval below (record the plan in Satelles, mark the phases, hand over). In every other case:

Present first, as a list of its own, the **assumptions and deliberately unchanged behaviour** (plan item 10) in the user's words — the user approves those, not a risk line in `plan.md`. Then files, interfaces, AC→test mapping, work packages, risks, external integrations with their sources, review outcome — for S together with the specification in one message. With `Satelles: <dir>`, at M and L, record the plan right after the approval and start its block sentences (PIPELINE.md → *Satelles*); a refusal is fixed once, never asked. In an own project say in one line that a yes also covers the PR and the merge, and on a yes write `PR pre-approved: yes` as *Project kind* → *The yes* asks. Wait for approval — on an unattended run (PIPELINE.md ground rule 15) the orchestrator records the plan's choices under **Decisions to confirm** instead; record it with a timestamp in `state.md`, mark phases 4–5 `done`/`skipped`, hand over to `implement-build`.
