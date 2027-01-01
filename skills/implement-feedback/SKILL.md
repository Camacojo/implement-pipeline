---
name: implement-feedback
description: Process feedback on a PR or on test results for a change delivered with the implement pipeline — collects review comments from the PR, ticket comments and the user's own remarks, classifies each item (defect, requirement change, question, out of scope), gets the user's decision, then runs the delta through implement-build, implement-review, implement-verify and implement-deliver (update mode) on the same state directory as round 2, the last one; what comes after that is decided per point (fix, separate ticket, accept); feedback the user judges by trying it (interaction, a POC) goes through a try-out loop first, each item served on the line's port as soon as it is built, with review, gates and delivery once at the end; a POC skips those entirely until a promote round turns it into the implementation. Triggers on "process the feedback on <PR/ticket>", "/implement-feedback <slug | ticket | PR url> [feedback text]" and their equivalents in the user's language.
allowed-tools: Agent, AskUserQuestion, Read, Grep, Glob, Bash, Edit, Write, Skill
---

Read `PIPELINE.md` in the `implement` skill directory (`../implement/PIPELINE.md` relative to this skill's base directory) first, then the sheet of your provider it points to. This skill needs an existing run: a state directory with `spec.md`, `plan.md` and, at M and L, `contracts.md` (at S the contract delta below goes in `plan.md`). Without one, stop and say which run is missing (a change not built with the pipeline first needs `implement-spec` to reconstruct spec and ACs from the PR).

A failed check on the PR is not feedback but a repair (`implement-deliver` Phase 10, step 4).

**In Paco** a round is only for a ticket that is still open. When its PR is merged or its ticket closed, start no round on this state directory: a change becomes a new ticket with its own conversation (PIPELINE.md → *Paco mode*, *One ticket, one conversation*); a question is simply answered.

## Round intake

1. **Locate the run.** Resolve the argument (slug, ticket key or PR URL) to a state directory; read `Round:` in `state.md` (PIPELINE.md → *Rounds*).
   - **Round 1 is over:** this is round 2. Start it as PIPELINE.md → *Rounds* describes.
   - **Round 2 is over:** there is no third. Collect and classify as below, then put the points to the user in one question with **Fix**, **Separate ticket** and **Accept** per point, recorded under `## Open points`; a comment in which the user already decided is not asked back. Only *Fix* goes through the delta run, within round 2, with the rows 6–11 of the phase table reopened.
   - **A POC** has no rounds: go to the *Try-out loop*.
   - **The run has not opened its PR yet:** the feedback joins the round that is running.
2. **Collect feedback** from every source and record each item as `F-n` in `feedback.md` with source, author, verbatim quote, location (file/line, AC, ticket):
   - PR review comments and inline comments (`gh pr view --comments`, `gh api .../pulls/N/reviews`, `.../pulls/N/comments`; GitLab equivalents), newer than the last delivery in `pr.md`;
   - ticket comments newer than the last round;
   - the user's own text from the invocation;
   - with `Satelles: <dir>`, the user's review in Satelles: `<implement dir>/satelles.sh feedback <PR url> [<state dir>/satelles/review.json, when it exists] --sinds <date of the last round in pr.md>` lists the judgments on this change (each with the id `category|path|slug` and, for our findings, their title and resolution) and the user's comments on files and lines, newer than that date. `reported` (*Valid → report*) and a note are items; `accepted` (*Later*) is out of scope unless the note says otherwise; `invalid` on a finding we fixed is a question (undo the fix?), on an open one no item; `resolved` no item. A finding stays in `satelles/review.json` whatever the judgment, so the judgment stays attached to it;
   Deduplicate; keep the reviewer's wording.
3. **Classify each item** and propose a decision:
   - **Defect** — the built behaviour violates an existing AC or a project rule → fix; the exposing test is strengthened first. **No spec change**; the contract delta is the changed paragraph(s) of `contracts.md` plus the minimal test list (ground rule 13) and one changelog line in `plan.md` — two to three minutes, not a rewrite.
   - **Requirement change** — new or changed behaviour → new `AC-n` or amended `AC-x` in `spec.md` (that AC's text only); the contract change applied in `contracts.md` in place, with a changelog line in `plan.md`.
   - **Question / discussion** — no code; draft the answer.
   - **Out of scope** — draft a follow-up ticket summary.
4. **Checkpoint.** When the only source is the user's own instruction in the invocation and its classification is unambiguous (one item, clearly a defect or a concrete requirement change), do not ask: state the classification, the affected ACs and the size class in one message and proceed; In every other case present the table: item, quote, classification, proposed decision, and for questions the draft answers. The user confirms or reclassifies. Record decisions with timestamps in `feedback.md` and `state.md`. Requirement changes that alter the plan's interface contracts get their plan delta written before proceeding (orchestrator for S-sized deltas, `implement-plan` Phase 4 for larger ones).

## Try-out loop (before the delta run)

Round 2 on behaviour the user judges by trying it — interaction, motion, feel, a proof of concept, anything the user is looking at in a browser while giving feedback — does not go through review, verification and delivery per item. Measured: a POC round that carried every item through the full cycle gave the user the first tryable state after an hour, and the next five items were already waiting; that is the opposite of steering. Enter the loop when the user asks to try things as they land, when the run is a POC, or when the items are about interaction or appearance in a UI the user can reach locally; say so in one line and record it in `state.md`.

1. **Serve the branch.** Start (or keep) the project's server on the line's own port from the working copy, so a rebuild is what the user sees (`PIPELINE.md` → *Environment*, rebuild awareness). Name the URL once.
2. **Build item by item.** Each item is built in its own small step (the orchestrator itself for XS, otherwise one developer with one item per brief); the step ends when the item's own unit tests are green and the bundle is rebuilt — not when the suite, the review or the verifier is done. Then report one line: `Item F-n is on <url>: <what to try, where>`. Items that arrive while a step runs are queued, not merged into the running brief.
3. **Take the next feedback.** The user tries, and new items come in the same way (intake steps 2–3, no checkpoint table). Classification is stated, not asked. A question the build raises (direction of a gesture, a threshold, which blocks take part) goes to the user at once, in one question, with the orchestrator's default already built so the user judges the result rather than the description.
4. **Close the loop when the user says the state is good** (or asks for the PR). Only then: one review of the whole round's diff, one gate run, the evidence of the affected ACs, one delivery. However many items passed, the loop is one round. The round section of the PR lists the items in the order they landed.

While the loop is open, no full suite, no reviewer and no verifier are started; a run that was already started finishes but is not repeated. The timing table of the round records the loop as one phase with the number of items and the time from each item's arrival to its `is on` line.

**On a POC** (`mode: poc` in `state.md`, PIPELINE.md → *POC mode*) the loop is the whole round: when the user says the state is good, commit and push, refresh the PR body (round section in landing order, decisions taken, the opening line that the POC is unreviewed and unverified, what promotion still needs) and keep the PR a draft. No review, no full suite, no verifier, no delta run. Unit tests of the touched DOM-free modules stay green per item; a red elsewhere is named, not fixed, unless it is the item's own doing.

## Promote (a POC becomes the implementation)

Triggered by the user's decision (`/implement-feedback <slug> promote` or the equivalent in words). This is round 1 of the real run, over the whole branch and not per item:

1. Remove `mode: poc` from `state.md`, set `Round: 1 of 2`, and complete `spec.md` (ACs for what the POC shows and what feedback changed) and `contracts.md`/`plan.md` (the interfaces the POC added), with one checkpoint for both; size the branch as a normal run.
2. `implement-build` Phase 6 for the ACs whose interface now exists (tests-first, minimal set per AC), Phase 7 for what the tests expose; the fast gates.
3. `implement-review` on the full diff against the base branch, exported as `diff-promote.patch`; `implement-verify` for every AC after the gates.
4. `implement-deliver` in update mode: title without `POC:`, body in the normal form, the PR taken out of draft (`gh pr ready`), ticket evidence per AC.

## Delta run

Scope for the phase skills is the set of ACs marked in `feedback.md` (defects → their AC; changes → the new/amended ACs). First size the delta (PIPELINE.md → *Size classes*) and record it in `state.md`. With `Satelles: <dir>` (PIPELINE.md → *Satelles*), a requirement change updates `satelles/intent.json`, a change of the file list `satelles/plan.json`, and the round's builder updates the notes of the files it changes; after a change of the intent run its check again and record it early (`implement-spec` Phase 2 step 6); a run with `satelles/plan.json` checks and records the plan again once `feedback.md` is written, with `--ronde 2` (PIPELINE.md → *Satelles*, *Plan*, step 4); add the path of a file still to be built to the intent only after the build, because the diff is no longer empty; the round's Phase 8 adds its findings to `satelles/review.json` (the earlier ones stay; a finding the round fixes gets `resolved` with round 2); `implement-deliver` links them with `--ronde 2`. A new or changed AC gets its line in `coverage.json` and the coverage check runs again before the build (`implement-plan`). In Paco, who builds the delta and in which conversation the round runs follow PIPELINE.md → *Paco mode* (a builder, in the ticket's own conversation).

**XS** (PIPELINE.md → *Size classes*): the orchestrator does the build itself — strengthen or rewrite the affected tests (minimal set), run them red, apply the fix, run lint plus the affected test files, then the fast gates. Review as at S: nobody for visible work, otherwise one independent reviewer (patch by path), next to `implement-verify` for the affected ACs once the gates have finished (shared test backend). Blocking findings: fix, gates again, new evidence for the affected ACs. Then `implement-deliver` in update mode. Expected wall time in the order of ten minutes plus checkpoints. When only literals change, do the completeness grep instead (old and new literal in `src/`, `tests/`, docs, PR body, ticket comments) and refresh the affected images.

**S and larger:** invoke in order:

1. `implement-build` in delta mode — Phase 6 for the defective ACs (red first, minimal set; a changed or new AC follows PIPELINE.md ground rule 13) with the developer briefed in the same message, Phase 7 make-green, then the orchestrator's fast gates (including the minute-long API script).
2. `implement-review` — on the diff since the last round's commit only, exported as `diff-<round>.patch` and passed by path. For an S-sized delta step 3 starts in parallel with the review.
3. `implement-verify` in delta mode — affected ACs with fresh evidence of their kind; the row of an unaffected AC stays as it is.
4. `implement-deliver` in update mode — push to the existing branch, PR body round section, replies to the addressed review threads; then Phase 11 again on the new last commit: the heavy checks, ticket comment and changed evidence, re-request review.

Questions are answered in their threads during step 4 with the approved text; out-of-scope items become tickets only when the user said so in the checkpoint.

Then the merge by project kind (`implement-deliver` → *Merge*). Print the round's timing table. Stop; further feedback comes in with the same command and, after round 2, is decided per point.
