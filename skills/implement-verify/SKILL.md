---
name: implement-verify
description: Phase 9 of the implement pipeline — per acceptance criterion the evidence that fits: a few targeted images (or a short video) of the real application for a visible change, the test result for logic behind it, with a caption that explains it; shown to the user in the round. Usable standalone to (re)verify a change and collect evidence ("verify <ticket> and collect evidence", or the same in the user's language). Triggers on "/implement-verify <slug>".
allowed-tools: Agent, Read, Grep, Glob, Bash, Edit, Write
---

Read `PIPELINE.md` in the `implement` skill directory (`../implement/PIPELINE.md` relative to this skill's base directory) first, then the sheet of your provider it points to. Requires `spec.md` (ACs), `coverage.json` (the evidence kind per AC) and the project's "how to run / verify" docs; delta mode (from `implement-feedback`) verifies only the ACs marked in `feedback.md` plus a regression note for the rest. Writes `evidence/` and `evidence.md`.

## Phase 9 — Verification with evidence

**The evidence follows the criterion**, not the tooling. `coverage.json` names the kind; correct it when the build shows the other kind fits better.

- **`image` — a change one can see** (layout, an error message, an element that appears): a few targeted images of the real application, usually one per criterion.
- **`test` — logic behind it** (a calculation, a rule, a permission, a job): the result of the tests that prove it, no image. The caption says in plain words what was tested and how many tests passed; the output goes to `evidence/` as a log.

A criterion gets one of the two. No image is made of something an image cannot prove, and a visible criterion is not closed on a test alone.

**S:** no verifier agent. The orchestrator runs the tests it added or touched once, takes the images with their screenshot option or by hand, and writes `evidence.md`. A verifier only when a criterion cannot be shown that way. The rules below on captions and clarity still apply.

M/L: brief a **fresh** verifier agent with `spec.md`, `coverage.json`, the relevant project-docs sections (environment, URLs, test accounts, tooling) and the rules below. It shows every AC in scope as a user or client would meet it:

- UI: the real application, driven in a browser (provider sheet, *Drive the application*, or the project's own script), against the project's local/test environment and test accounts.
- API/service: the test result; a real HTTP call with request and response where the tests do not cross the real boundary.
- CLI/batch/other: the test result, or the captured output of one run.

Evidence rules — files in `evidence/`, one row per AC in `evidence.md` (`| AC | Kind | Files | Caption | Verdict | How |`, PIPELINE.md → *What the run records*):

- **Screenshot** when one visual state proves the criterion; crop when it helps.
- **Video** when the proof is a change across steps: a value that stays or changes after an action, a before/after within one flow, timing or animation. A single screenshot of the end state cannot show it (measured: two screenshots of an edit dialog, before and after saving unchanged, did not let the user see that the bug was fixed). Keep it short and put the AC in the file name. A side-by-side before/after image, each side labelled "before" or "after", is the alternative when a video cannot be recorded.
- **The explanation goes next to the picture, not into it.** No title or caption band in the image: every viewer of the evidence (the side panel, the PR, the ticket comment) shows the caption next to it, and a band only repeats it and covers the page. Every image and video gets its caption in `evidence.md`, and its file name carries the ticket key and the AC (`abc-123-ac2-<what>.png`), so a downloaded or forwarded file still says where it belongs. The caption states:
  - what was done (steps, and the environment where it matters, e.g. "browser in UTC");
  - what the reader should see (the value or element to look at and what it must be);
  - for a before/after, which side is which.

  A project whose docs ask for the explanation inside the picture keeps a caption band.
- **Point with a callout.** When the reader has to look at one element, put a small speech bubble next to it, a few words long ("stays 14:00"), with its tail on the element: injected before the screenshot or recording (an absolutely positioned element placed from the target's bounding box via `page.evaluate`) and removed afterwards. In a video the bubble moves with the step. Images in the project's regression scripts get the same callout call, so the next run produces it too.
- **Language.** Captions and callouts are in the user's language (the language the user writes in) unless the project docs name another; the ticket comment that carries them follows the ticket's language.
- **No visual evidence is better than unclear evidence.** When the behaviour cannot be shown plainly in an image or a short video (a date that stays the same, an absent error, a backend effect), attach nothing to the ticket. The ticket comment then states in plain words what was checked, how, and that it works, and the text log stays in `evidence/`.
- **Text log** (test output, request/response, command output) for everything without a visual — kept in `evidence/` for the PR and the reviewers, not for the ticket.
- Evidence that does not prove an AC is noise. Test data the verifier changes (e.g. a fixture row) is restored and the restoration verified.

**The walkthrough lives in the project, not in the run** (PIPELINE.md → *Verification has one layer*). The checks for the ACs were added to the project's regression scripts in Phase 6 or 7, with screenshot calls. The verifier therefore does not write a script of its own — not in `evidence/`, not anywhere: a second script of the same checks costs as much as the first and is invisible to the next run. Its brief is:

1. Run **the part of the project's scripts that shows the ACs in scope** once, with the partial option and with the screenshot/output option pointed at `evidence/` (the project docs name both; a project whose scripts lack one gets it added to the script — it is a project asset — rather than a separate walkthrough). The whole script is a heavy check: it runs on the last commit, in Phase 11. Copy the run's log to `evidence/`. A red check is reported to the orchestrator with the failing output and is not retried: a code defect goes through `implement-build` Phase 7 to the package that owns the AC, a check defect (wrong selector, wrong expected value, an older check that does not know the new output) is corrected by the orchestrator and recorded in `tests.md`; afterwards only the affected part is re-run.
2. Map every AC to the check names and images that prove it, in `evidence.md`. A check that proves an AC is named after it in the script (Phase 6 rule); an AC of kind `image` without an image is a defect of the Phase 6/7 script work — add the screenshot call to the script, note it, and take the image in the partial re-run rather than by hand. If an AC has no check at all, say so and produce the evidence by hand (next step).
3. Add only what the scripts cannot show: a screenshot of a state the script does not visit, a request/response pair for an error case the script does not send, the proof that data the walkthrough created is gone again. Each such addition is one short log or image and a line in `evidence.md`; if it is a check worth keeping, it goes into the project's script for the next run, not into a run-local file.
4. Time box: when step 1 covers every AC, the phase is a run and a mapping — the script's own duration plus minutes, not an hour. Hand-made evidence gets **two attempts**; when the second fails, the verifier saves the textual proof it has (the accessibility snapshot, the response body) and reports what it could not prove rather than building tooling or hunting for a state it cannot reach (measured: five minutes chasing a screenshot whose textual proof was already on disk).

Values a re-run needs (ids, labels, names) live in the project's `expected.json` (or equivalent), so a later round that only changes values updates that file and re-runs the script without a new agent.

**Integrations that were not called for real** (PIPELINE.md ground rule 14). When an AC depends on an external service and the walkthrough reached it only through a fake server, a mock or a different provider (no key, no account), its verdict in `evidence.md` is `not verified live — <what was substituted>`, not `pass`, and `evidence.md` ends with an **Open risks** section listing each such integration and what a real call would have to show. The phase may complete with these open; they go to the user in the final report and the PR body.

Verifier constraints: one run of the affected part; **no full-suite run** (a "suite green" AC references the orchestrator's gate log); output written to a directory the project's test runner does not wipe, copied to `evidence/` immediately; no test data left behind, and the cleanup proven (a count or a GET before and after).

A failing AC goes back to `implement-build` Phase 7 with the evidence attached, and only the affected part of the scripts runs again. An AC that still fails after that goes to round 2, and after round 2 to the user (PIPELINE.md → *Rounds*). Phase 9 of a round is complete when every AC in scope has its verdict.

**Show the evidence to the user** right away, before the PR opens: list files with their AC. In Paco the werkplaats ticket shows them from `evidence.md` (PIPELINE.md → *Paco mode*): say in one line that the evidence is there, and open no page or viewer of your own; in another environment with a side panel, as a page there. Do not open them in a separate viewer such as Preview, which duplicates that view. Keep copies outside the state directory: a worktree is often removed right after the merge, and a re-verification overwrites files, both of which leave dead links while the user still wants to look and give feedback. Copy the evidence to `~/Documents/implement-evidence/<repo>/<slug>/<round>/` (`<round>` is `1` or `2`; never overwrite an earlier round), show it from those copies, and without a side panel print the copies' paths as links. Name the folder to the user. Attaching the evidence to the ticket happens in `implement-deliver`.

Mark phase 9 `done` with timestamps; hand over to `implement-deliver`.
