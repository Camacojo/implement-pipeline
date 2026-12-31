---
name: implement-spec
description: Phases 0–3 of the implement pipeline — project-knowledge check of the agent docs, intake of a ticket (Jira, GitLab, GitHub issue, …) or description with size triage, questions beforehand where the ticket leaves something open, specification with assumptions and testable acceptance criteria, and an optional visual design round. Usable standalone to produce only a specification ("write the spec / acceptance criteria for <ticket>", or the same in the user's language). Triggers on "/implement-spec <ticket or description>".
allowed-tools: Agent, AskUserQuestion, Read, Grep, Glob, Bash, Edit, Write, Artifact, WebSearch, WebFetch
---

Read `PIPELINE.md` in the `implement` skill directory (`../implement/PIPELINE.md` relative to this skill's base directory) first. This skill covers phases 0–3 and writes `state.md`, `spec.md`, `coverage.json` and `design.md` in the state directory.

## Phase 0 — Project knowledge

Read `CLAUDE.md` / `AGENTS.md` at the root and in every sub-project, plus the documents they link. Check that they answer:

1. **Code style and formatting** — formatter/linter, config location, run command.
2. **Language conventions** — code, comments, tests, commits, PR text, UI strings, user communication.
3. **Architecture conventions** — where each kind of code lives, patterns to follow and to avoid.
4. **Test conventions** — types, locations, naming, fixtures/test data, how to run all and one.
5. **Quality gates / definition of done** — the commands that must pass, and which of them are heavy: slow, queued or only required before a merge (PIPELINE.md ground rule 9).
6. **Workflow** — base branch, branch naming, commit format, PR/MR title and body, reviewers, labels, merge style, release relation, the project kind (PIPELINE.md → *Project kind*; not named is client, never ask for it), and in a client project `Human code approval: required | optional` — whether the user approves the code on the PR before the pipeline asks other reviewers and moves the ticket (`implement-deliver` Phase 11). When the docs do not say, ask once and write the answer down. Say in that question what `optional` means: the PR, the ticket comment and the request to other reviewers then go out without another question.
7. **Review checklist** — project-specific risks linters do not catch, the file-size limit (default 500 lines), and any deliberate deviation from the language's or framework's best practices.
8. **Ticket system** — tracker, project keys, PR linking, the status when work starts and when the PR is ready (exact workflow names), assignment rule, how evidence is attached (tooling, limits).
9. **Verification** — how to run the app locally, URLs, test accounts/tokens, how to drive the UI and take screenshots, available tooling.
10. **Design** — UI framework, design system, where designs live, how mockups are made (UI projects only).
11. **Repository layout** — one repo or several, dependency order, what deploys separately.
12. **Skill shadowing** — a project-local skill with the same name as one of the pipeline skills (`.claude/skills/implement*/`) shadows it. If one exists, move what is still relevant into the project docs and remove it (ask when tracked in git).

For every topic that is missing or ambiguous: analyse code and history (linter configs, branch names, PR titles/bodies, test directories, CI config), draft a proposal, present all proposals together. Contradictory evidence (e.g. three branch-naming styles) is never resolved silently: ask via AskUserQuestion. Write approved answers into the project's docs (root or sub-project, in the docs' language) and record in `state.md` which docs were consulted and amended. When everything is covered, report `Project knowledge complete` in one line (in the user's language). Never skipped; cheap when the docs are complete.

## Phase 1 — Intake and triage

1. **Input.** Ticket key: fetch it with the ticket tooling (MCP, CLI, API): summary, description, acceptance criteria, attachments (designs!), comments, linked issues, priority. Tooling unavailable → say so and ask the user to paste it. Description: keep the user's wording.
2. **State directory** and `state.md` with the slug, the lines `Ticket:`, `Size:`, `Type:`, `Project kind:` and `Round:` (PIPELINE.md → *What the run records*) and the phase table. Copy this table literally, one row per phase, also when a run stops after the design or phases are done together; never merge or drop rows (a missing row shows as an open step in tooling such as Paco's werkplaats, even after the merge):

   ```
   | Phase | Status | Start | End | Note |
   |---|---|---|---|---|
   | 0 Project knowledge | todo | | | |
   | 1 Intake & triage | todo | | | |
   | 2 Specification | todo | | | |
   | 3 Design | todo | | | |
   | 4 Plan | todo | | | |
   | 5 Plan review | todo | | | |
   | 6 Tests first | todo | | | |
   | 7 Build | todo | | | |
   | 8 Code review | todo | | | |
   | 9 Verify | todo | | | |
   | 10 Pull request | todo | | | |
   | 11 Final checks | todo | | | |
   ```
3. **Affected repositories.** One branch and one PR per repository; note dependency order (API before client).
4. **Environment.** Start what tests and verification need, in the background (PIPELINE.md → *Environment*).
5. **Ticket status.** Move the ticket to the project's "work started" status and apply the assignment rule; record it.
6. **Satelles.** Run the detection of PIPELINE.md → *Satelles* and record `Satelles: <dir>` or `Satelles: none` in `state.md`.
7. **Size triage** S/M/L per PIPELINE.md → *Size classes*, with the reason on the `Size:` line. Pick the smallest class that fits: most acceptance-session findings (a colour, a width, a label, a tooltip text) are S, and the full M machinery for them costs several times the change.
8. **Defect or change.** `Type: defect` when the ticket reports something that does not work as it should: Phase 6 then starts with the test that shows it (ground rule 13).

## Phase 2 — Specification

1. **Current behaviour.** Read the relevant code; for M/L delegate the fan-out to an `implement-reviewer` agent (or `Explore` when the types are not installed) with concrete questions — **unless the orchestrator built or reviewed this area earlier in the same session and no context compaction has happened since** (a compaction leaves a summary, not the code; the shortcut then costs the whole files again in the orchestrator's context — PIPELINE.md → *Context budget*), in which case write what you already know into `spec.md` and skip the agent. An explorer that reports back what you wrote an hour ago costs a full agent for no new information. Record findings in `spec.md`.
2. **Questions and assumptions.** A question is asked only when it is material (ground rule 5) and the ticket, the project docs and the code leave it open; the rest becomes a numbered assumption with a default. An assumption about a third-party service (API generation, model names, limits) is looked up in the vendor's current documentation and carries its source (ground rule 14).
   - **M and L: before writing the specification**, all questions in one AskUserQuestion, once; wait for the answers and record them under `## Questions`. Nothing open: no question.
   - **S:** no separate question round. A question that is really material goes into the checkpoint on spec and plan.
   - A question the project docs could have answered is noted under *What was missing* (ground rule 19).
   - **"Leave as is" is a choice with a consequence.** An option that keeps current behaviour next to the new rule states in plain words what it leaves behind (data that no longer matches, a path that still behaves the old way), and the option "make it consistent with the new rule" is always offered next to it. A chosen "leave as is" is recorded in `spec.md` under **Deliberately unchanged**, with that consequence, so the plan and PR checkpoints show it again.
   - **A counter-question is not an answer.** When the user answers with doubt or a question of their own ("but that never happens, does it?"), answer it first in text, in plain words, then ask again with the option that follows from it (often "drop it from scope") — before Phase 4 starts and before any planner is briefed. Never ask the same question again with only the options reworded.
3. **Design needed?** Only for a new screen, interaction pattern or layout change; a field, column or button in an existing pattern is not. If needed and absent: ask the user to supply one or offer Phase 3.
4. **Acceptance criteria.** `AC-1 … AC-n`, Given/When/Then, each independently testable: happy path, every error and edge case found, authorization cases, non-functional criteria where relevant. Explicit **Out of scope** list. Every criterion is a list item that starts with its id. The AC texts are written in the user's language (the language the user writes in) unless the project docs name another for specifications: the user reads them at the checkpoints and next to the evidence. Identifiers, contracts and test names keep the project's code language.
   Write `coverage.json` with the evidence that fits each criterion: `image` for a change one can see (layout, an error message), `test` for logic behind it. The plan adds the steps.
5. **Does the size still hold?** Now that the intent is written, compare it with the class. Larger or smaller: change the `Size:` line and go on along the route of the new class (PIPELINE.md → *The size follows the intent*), with the questions of step 2 when S became M or L.
6. **Intent for Satelles** (only with `Satelles: <dir>`): write `satelles/intent.json` from the spec (one `satelles/<repo folder>/intent.json` per repository when there are several) (PIPELINE.md → *Satelles*), and update it when the checkpoint changes the spec. `acceptanceCriteria` holds every AC of the spec as `{ id, text }`: the id as written, the text copied literally (shortening is allowed, rewording is not); with several repositories every intent holds all of them. In `spec.md` every criterion is a list item that starts with its id, and nothing else starts a line or list item with an AC id; elsewhere, such as in an assumption, the id comes later in the sentence. Before the checkpoint, and again when it changes the spec: `<implement dir>/satelles.sh check intent <intent.json> --spec <state dir>/spec.md --repo <repo> --base <the ref the PR targets>` (outcomes: PIPELINE.md → *Satelles*, *Check*), and right after it `<implement dir>/satelles.sh early intent <intent.json> --run <state dir> --repo <repo> --base <the same ref> --taal <code>` (PIPELINE.md → *Satelles*, *Early*): Satelles has the intent from here on, and Phase 10 links it to the diff. Any later change of the intent repeats both.
7. **Checkpoint.** Present questions answered, assumptions and what stays deliberately unchanged (each with its consequence), ACs, out of scope, design decision. Wait for approval; record the approved version. In an own project this checkpoint lapses when the user already said yes to building this and the spec stays within that, or when the user notices nothing of the change (PIPELINE.md → *Project kind*); then ask only what is new or material, and always what the *always a question* list names and the yes did not. When it does not lapse in an own project, say in one line that a yes also covers the PR and the merge, and on a yes write `PR pre-approved: yes` as *The yes* there asks. **Size S:** do not stop here — `implement-plan` presents spec and plan together.

## Phase 3 — Visual design (only when needed)

Otherwise record `skipped: no UI change` or `skipped: design supplied (<reference>)`.

1. Brief a designer agent with the spec, the project's UI conventions and the constraint **reuse existing components and patterns**.
2. Output, in order of preference per project docs and tooling: the project's design tool (e.g. Figma when configured), an HTML mockup via the Artifact tool, or an annotated screenshot of the existing screen. Load the `design` or `frontend-design` skill if available.
3. Show it to the user, collect feedback, iterate until approved. Record reference and rounds in `design.md`; add the reference to `spec.md`.

Mark phases 0–3 `done` (or `skipped`) with timestamps in `state.md` and hand over to `implement-plan`.
