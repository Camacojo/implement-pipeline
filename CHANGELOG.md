# Changelog

All notable changes to the implement pipeline are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- More that the code reviewer looks for (`implement-review` Phase 8, part 2): failures that stay silent (part C), the
  history of removed code (part D), missing tests rated by damage (part E), lasting consequences listed for the PR (part
  F), and, only when the change touches it, security with a written attack (part G) and performance (part H). The
  reviewer counts the callers of changed names itself, names code smells as a judgement call and flags comments the
  change made untrue. Findings of part 2 carry a certainty; a non-blocking one is reported from 80, a blocking one below
  that is reported as unverified and settled by the orchestrator. Every review delivers an account of what was read and
  what could not be verified (`review-account.md`).
- Part notes in Satelles (PIPELINE.md → *Satelles*, *Part notes*): `satelles.sh parts` prints the parts of the map the
  diff touches, and once the head model is updated the run records one line per part, so the PR shows every part
  described, new ones included. With an older Satelles the run records the file notes alone.
- Provider sheets (`skills/implement/providers/claude.md`, `codex.md`; PIPELINE.md → *Providers*): the rules no longer
  name a model or a tool. They use three strengths (light, standard, strong), roles and named actions; the sheet of the
  provider says which model and tool that is, and what replaces what it lacks. Phases, files, checkpoints,
  who reviews and merge rules are unchanged. New: an independent code review is never replaced by the author's own
  reading (without one the PR stays a draft and the user decides), and a plan review that was not independent is said
  so. Paco mode is recognised by `PACO_GESPREK` instead of a tool name.
- The plan's block sentences come from the planner (PIPELINE.md → *Satelles*, *Plan*): at M and L it writes one sentence
  per touched block after the check and records the plan with `satelles.sh early plan`, before the checkpoint and again
  after every change. The server is asked to write them only when the file has none, as with an older Satelles.
- Intent and review in Satelles before there is a diff (PIPELINE.md → *Satelles*, *Early* and *Link*): `satelles.sh early
  <intent|review>` records them for the run right after they are written and after every change, `satelles.sh link` ties
  the latest version to the diff of the commit before the push. An older Satelles skips the first and records with the
  second, as before.
- Project kind (PIPELINE.md → *Project kind*): `own` or `client`, named in the user's own instructions, unknown is client.
  It decides which checkpoints lapse, how many reviewers M and L get, and who merges. In an own project the run merges
  itself when every check passes and the user's yes covers it; in a client project never on its own accord. An approved
  spec releases the plan in an own project unless the plan deviates; this replaces the setting `Plan checkpoint`.
- Rounds (PIPELINE.md → *Rounds*): build, review, evidence and pull request are one round, at most two per run. After
  round 2 the user decides per open point: fix, separate ticket or accept. The PR opens inside the round without a
  question and round 2 updates the same one.
- Who reviews (PIPELINE.md → *Who reviews*): one definition of visible work. At size S, in every project, visible work
  and documentation only get no reviewer, everything else gets one. A reviewer is at least as strong as the builder.
- The review has two parts, first on the intent (everything asked is built, nothing extra), then on the code.
- Coverage check before the build at every size (`coverage-check.mjs`, `coverage.json`): each criterion has a plan step
  and an evidence kind, `image` for a visible change and `test` for logic.
- `satelles.sh map <repo>`: the planner starts from the architecture map of Satelles at M and L.
- What the run missed (ground rule 19): what a run had to guess or ask becomes one line in the project rules after the merge.
- *What the run records* (PIPELINE.md): the literal form of size, round, builders, coverage, review, evidence, open points,
  final checks and what was missing, for tooling that shows a run.
- Review set per project (`implement-review`, item 0): project docs may say which changes get no reviewer and how many the
  others get. Without such a rule nothing changes.
- After the merge (PIPELINE.md ground rule 18, `implement-deliver` Phase 11): `state.md` keeps a checklist of what still has
  to happen once the PR is merged (a deploy to follow, a ticket transition, a check planned for later). Whoever does a
  step ticks it; tooling such as Paco's werkplaats keeps the ticket open until the list is done.
- Early check of the Satelles files (PIPELINE.md → *Satelles*, *Check*): `satelles.sh check <intent|plan|review>` runs
  the refusals of recording right after a file is written, without recording it: the intent before the spec checkpoint,
  the plan before the plan checkpoint, the review after the merge and after every fix round. It never stops a run; an
  older Satelles skips it with one line. `implement-spec` now says that the intent holds every acceptance criterion of
  the spec, literally, and `review-artefact.mjs` reports every problem of the review file at once, each with its place.
- One ticket, one conversation (PIPELINE.md → *Paco mode*): in Paco, feedback after a ticket is done, a side track or a
  second step becomes a new ticket with its own conversation; a round stays in the ticket's own conversation.
- The review is recorded with the run's size (`satelles.sh review … --maat <S|M|L>`), so Satelles starts its Codex
  second opinion by itself at M and L; `satelles.sh artefact review … --motor codex` asks for it on request.
- One review file with Satelles (`implement-review` → *One review file*): every review party of Phase 8 (checklist
  reviewer, Satelles reviewer, code-review) writes in Satelles' finding format with `blocking`, `by` and `decision`;
  fixed findings stay with their round and commit, `review.md` is generated from the file, an after-reading covers
  commits after the review, and `implement-feedback` reads the user's judgments and comments in Satelles
  (`satelles.sh review`, `review-md`, `feedback`).
- Satelles reviewer (PIPELINE.md → *Satelles*): with Satelles on the machine, Phase 8 runs Satelles' own
  review (`change-review`, `opus`) next to the checklist reviewer, fixes its findings before the PR and records
  the review with `resolved` marks, so Satelles shows it at once instead of reviewing the PR again after it opens.
- Satelles (optional, PIPELINE.md → *Satelles*): when Satelles is on the machine, the run writes what it already
  knows in the schemas of Satelles' shared skills and records it with `satelles artefact`, so Satelles opens a
  pipeline PR without Claude jobs of its own: the intent from the spec (`change-intent`), the planned files from
  the planner (`plan-read`), a note and weight per changed file from the developers (`change-notes`). Intent and
  notes are recorded after the local commits of Phase 10 (they are keyed on the diff), the plan after its
  checkpoint; after the PR the projection starts in the background. New helper `skills/implement/satelles.sh`;
  without Satelles nothing changes.
- Paco mode: the run writes `Paco-gesprek: $PACO_GESPREK` in `state.md` at the start and opens its
  werkplaats ticket itself (`stem/toon --pagina`) at the start and at every checkpoint.
- A run's worktree, state dir and local branch stay after the merge (ground rule 17); the user removes
  a finished run when they choose, in Paco with the cross on its Werkplaats card.
- Assumptions and "leave as is" choices are visible at every checkpoint. A "leave as is" option states its
  consequence and comes with the option to make it consistent; the plan lists assumptions and deliberately
  unchanged behaviour as an item of its own, presented first at the plan checkpoint, and again in a block
  in the final report and in the PR body.
- A counter-question from the user at a spec question is answered in text first, and asked again with the
  option that follows from it, before the planner starts.
- Project setting `Human code approval: required | optional` (Phase 0, workflow). With `required` the PR
  opens as a draft, the user reviews it in Satelles (or on the platform) from the findings of `review.md`
  listed with their resolution in the PR body, and only an approval on the current head commit releases the
  other reviewers and the ticket status. On GitHub a Satelles review with the verdict *Comment* counts, since
  GitHub refuses an approval of one's own PR.
- Reviewers check two things explicitly in every review (Part A0):
  - best practices for code and tests, including the regression and verification scripts, unless the
    project docs say otherwise;
  - file size, with the project's limit or 500 lines by default.

  A change that pushes a file over the limit, or adds a block to a file already over it, is blocking. The
  plan, the plan review, the briefs and Phase 0 carry the same two rules (PIPELINE.md → *Best practices and
  file size*).
- Ticket evidence explains itself: every image and video carries a caption band. It states the ticket key and the AC, what was
  done and what the reader should see. A change across steps (such as "stays the same after saving") is
  shown with a short video or a captioned before/after, not with a single screenshot. When the behaviour
  cannot be shown plainly, nothing is attached and the ticket comment says in words what was checked.
- POC mode: a run the user calls a POC gets a light spec and plan, skips review and verification, and is
  delivered as a draft PR titled `POC: …`. A promote round in implement-feedback turns it into the real
  implementation.
- Try-out loop in implement-feedback: feedback the user judges by trying it is built item by item and served
  on the line's port at once; review, the full gates, verification and delivery run once, when the user says
  the state is good.
- Ground rule 16: keep output out of the context (gate output to files, only touched specs while building,
  rebase before the gates, files read in ranges), since a run's cost is mostly cache re-reads.
- The pipeline's own agent types `implement-builder`, `implement-reviewer` and `implement-verifier`, with
  smaller tool sets and start contexts than `general-purpose`.

### Removed
- Size class S-presentational: it is size S with visible work.
- The question whether the PR may be opened.

### Changed
- Removing a validation or a guard on behaviour or data is never visible work (PIPELINE.md → *Who reviews*).
- Phase 10 is the pull request and phase 11 the final checks and hand-over; the table keeps its twelve rows.
- Heavy checks (long walkthroughs, slow or queued suites, what the project requires before a merge) run only on the last
  commit, in phase 11. Phase 9 runs only the part that shows the criteria.
- A defect starts with the test that shows it at every size. At M and L the questions come once, before the specification.
- The size is corrected when the intent turns out larger or smaller, and the run takes the route of the new size.
- At size S there is no plan and no map in Satelles, and no second reviewer next to the first.
- `review.md` generated from `satelles/review.json` has the coverage per criterion and a part, round and severity per finding.
- Every developer runs on `sonnet`, also for the core logic and fix rounds (PIPELINE.md → *Agent roster*). The agent types
  `implement-builder` and `implement-verifier` carry `model: sonnet`; the planner gets the strongest model explicitly and
  the reviewers stay as they were. Fewer tokens on the strongest model; the review is the safety net.
- Paco mode (PIPELINE.md): short messages in the user's language about what the user sees, non-material
  questions become assumptions, the werkplaats ticket instead of separate spec, plan, evidence and Satelles
  pages, other pages straight into the scratchpad, no CI polling in the turn, agent reports handled once, and
  feedback rounds through a builder or in a new conversation so the orchestrator's context stays small.
- The agent watcher is restarted with an absolute `node` path when `node` is not on the PATH; a run without a
  watcher is reported.
- Evidence carries no caption band in the picture any more: the caption sits in `evidence.md` and next to the
  image wherever it is shown, and the file name holds the ticket key and the AC. One element is pointed out
  with a small speech bubble next to it. ACs, captions and callouts are in the user's language.
- A change that skips existing audit, logging, events or listeners is a blocking review finding, and its fix
  restores the old behaviour completely. A new write path next to one that logs counts as a logging change
  for the decision to run the built-in `code-review` skill.
- Size S: the orchestrator builds, takes the evidence and checks the fixes itself, without a dev or verifier agent.
- Triage picks the smallest size class that fits; explorers and the designer run on `sonnet`.
- Evidence is opened from copies in `~/Documents/implement-evidence/<repo>/<slug>/<round>/`, so the user can
  still look at it after the worktree is removed or the evidence is re-taken.
- Regression-script checks: a UI check against an element the change adds is written with the code, not
  tests-first. The plan review treats a wrong test mode as blocking.
- A pending red run no longer holds developers: they work in a worktree while the shared stack has to stay
  unchanged.
- One author per regression script, in parallel. Each gets a 15-minute budget and is briefed with the
  script's map instead of the whole file.
- implement-build starts the agent watcher together with the briefs.

### Fixed
- `satelles.sh change` and `feedback` find the project again now that Satelles' `/open` redirects to `/review`; until
  this fix the head model of a pipeline PR was not updated.

## [1.2.0] - 2026-10-05

### Added
- `tools/release.sh`: one command to date the changelog, bump the manifests, tag, push and publish a release.
- External integrations are checked against the vendor's current documentation in the spec and plan, the
  plan review verifies that itself, and an integration that Phase 9 cannot call for real is reported as an
  open risk instead of a passed AC.
- Unattended runs record the checkpoints the orchestrator took itself as decisions to confirm, listed
  first in the Phase 10 report and the PR body.
- Watching agents: `skills/implement/agent-watch.mjs` measures each agent's active time against a budget per
  role and reports polling, repeated or long commands, tool timeouts, environment errors, compactions and
  error streaks; in `--wait` mode it runs in the background and wakes the orchestrator on the first new
  alert. PIPELINE.md says how to act on an alert.
- Agents never wait or poll for another agent's output; they report and end their turn.
- The dashboard shows gross and net run time (without the time spent waiting for the user) per run and per
  round, and an agent's working time instead of the time since it started.
- The code review flags added comments that restate the code or name the ticket.

### Fixed
- The dashboard reads progress markers that follow a sentence, so feedback rounds show their phases.
- The dashboard reloads after a reconnect, so changes missed while the server was down or the laptop slept
  show up, and a state directory that only holds files of another process is shown as not a pipeline run.

## [1.1.0] - 2026-09-26

### Added
- A live dashboard (`tools/dashboard`, Node 20+, no dependencies) that follows runs from the state
  directories and the Claude Code transcripts: phase track with clock-derived durations, running and
  finished agents with their latest output, files touched per agent and phase, the run documents,
  evidence gallery, journal, git merge detection, and feedback rounds as separate time windows.

### Changed
- Developers start alongside the test authors; verification is scoped to the touched layers; the
  regression scripts run once, in Phase 9; the express path is wider; plan review is contract-scoped.
- One model per role, 20-line agent reports and a context budget for the orchestrator.
- The phase table in `state.md` is mandatory and phase times come from the clock.

## [1.0.0] - 2026-09-22

First release as a Claude Code plugin.

### Added
- The eleven-phase pipeline as Claude Code skills: `implement` (orchestrator), `implement-spec`,
  `implement-plan`, `implement-build`, `implement-review`, `implement-verify`, `implement-deliver`
  and `implement-feedback`, with the ground rules, size classes, agent roster and state directory
  contract in `skills/implement/PIPELINE.md`.
- A Claude Code plugin manifest and marketplace entry, plus a symlink install for plain `/implement` names.

[Unreleased]: https://github.com/Camacojo/implement-pipeline/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/Camacojo/implement-pipeline/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Camacojo/implement-pipeline/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Camacojo/implement-pipeline/releases/tag/v1.0.0
