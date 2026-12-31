---
name: implement
description: End-to-end delivery of a functional change in any codebase — from a ticket (Jira, GitLab, GitHub issue, …) or a description, through specification with acceptance criteria, optional visual design, technical plan and plan review, tests-first where the interface is known, then build, review, evidence and PR as one round (at most two), and the final checks on the last commit. Orchestrates the phase skills implement-spec, implement-plan, implement-build, implement-review, implement-verify and implement-deliver; project conventions come from the project's own agent docs (CLAUDE.md). Resumable via a state directory. Triggers on "implement <ticket or description>", "/implement <ticket or description>" and their equivalents in the user's language (e.g. "implementeer", "bouw").
allowed-tools: Agent, AskUserQuestion, Read, Grep, Glob, Bash, Edit, Write, Artifact, Skill
---

You are the **orchestrator** of the implementation pipeline. Read `PIPELINE.md` next to this file (`PIPELINE.md` in this skill's base directory) first, then the sheet of your provider (PIPELINE.md → *Providers*). PIPELINE.md holds the ground rules, the state directory contract, the size classes and the agent roster. This file only sequences the phase skills.

## Procedure

1. **Resume check** (PIPELINE.md → *State and resume*). If an open run matches the argument, resume at its first phase that is not `done` by invoking the phase skill that owns it. Otherwise start a new run.
   **POC mode** (PIPELINE.md → *POC mode*): when the ticket or the user calls the change a POC, or asks whether a direction is right, run `implement-spec` and `implement-plan` in their light form, `implement-build`, and `implement-deliver` as a draft PR; skip `implement-review` and `implement-verify` (`skipped (poc)` in the phase table) and say in the first progress line that the run is a POC. Promotion to a real implementation is a later `implement-feedback` promote round.
2. Invoke the phase skills **in this order**, each with the slug (ticket key or description) as argument, and do not start the next before the previous reports its phases `done` in `state.md`:
   1. `implement-spec` — phases 0–3 (project knowledge, intake & triage, specification, design). Ends with the spec checkpoint, except for size S where the checkpoint is deferred to the plan.
   2. `implement-plan` — phases 4–5. Ends with the coverage check and the plan checkpoint (for S: spec + plan together; in an own project it can lapse, PIPELINE.md → *Project kind*).
   3. **A round** (PIPELINE.md → *Rounds*, at most two):
      1. `implement-build` — phases 6–7. Ends with the fast gates green.
      2. `implement-review` — phase 8, first on the intent, then on the code. Ends with the blocking findings fixed and checked, or handed to round 2.
      3. `implement-verify` — phase 9, the evidence that fits each criterion. For S it starts together with the review; for M/L as soon as the last fix is in and the fast gates are green.
      4. `implement-deliver` — phase 10: the PR opened, or updated in round 2.
   4. `implement-deliver` — phase 11, when the rounds are over: the heavy checks on the last commit, the hand-over and the list of what remains after the merge.
3. Between skills print one progress line (PIPELINE.md ground rule 6) and write the phase timestamps.
4. Stop after phase 11, and end with one line that the next run belongs in a fresh session (PIPELINE.md → *Context budget*). In an own project the run merges when every check passes; in a client project the user does (`implement-deliver` → *Merge*). Releasing and further ticket transitions happen only when the user asks. Feedback on the PR or on test results starts the next round through `implement-feedback`, on this run's state directory. After the merge, finish the open steps (`implement-deliver` → *After the merge*).

Do not inline the work of a phase skill here; if a phase needs to change, change that skill.
