---
name: implement-verify
description: Phase 9 of the implement pipeline — a fresh verifier agent walks through every acceptance criterion in the real application (Playwright for UI, HTTP calls for APIs, terminal for CLIs) and produces evidence per AC (screenshots and short videos with a caption that explains them, request/response logs), which is then shown to the user. Usable standalone to (re)verify a change and collect evidence ("verify <ticket> and collect evidence", or the same in the user's language). Triggers on "/implement-verify <slug>".
allowed-tools: Agent, Read, Grep, Glob, Bash, Edit, Write
---

Read `PIPELINE.md` in the `implement` skill directory (`../implement/PIPELINE.md` relative to this skill's base directory) first. Requires `spec.md` (ACs) and the project's "how to run / verify" docs; delta mode (from `implement-feedback`) verifies only the ACs marked in `feedback.md` plus a regression note for the rest. Writes `evidence/` and `evidence.md`.

## Phase 9 — Verification with evidence

**S and S-presentational:** no verifier agent. The orchestrator runs the spec it added or touched once with its screenshot option pointed at `evidence/`, maps each AC to its image in `evidence.md`, and adds a hand-made screenshot only for an AC the spec does not reach. A verifier (`sonnet`) only when an AC cannot be shown that way. The rules below on captions and clarity still apply.

M/L: brief a **fresh** verifier agent with `spec.md`, the relevant project-docs sections (environment, URLs, test accounts, tooling) and the rules below. It walks through every AC in scope as a user or client would:

- UI: the real application via Playwright (MCP browser tools or a standalone script) against the project's local/test environment and test accounts.
- API/service: real HTTP calls with request and response.
- CLI/batch/other: run it and capture the output.

Evidence rules — one entry per AC in `evidence/`, index in `evidence.md` (AC → file(s) → caption → verdict → how produced):

- **Screenshot** when one visual state proves the criterion; crop when it helps.
- **Video** when the proof is a change across steps: a value that stays or changes after an action, a before/after within one flow, timing or animation. A single screenshot of the end state cannot show it (measured: two screenshots of an edit dialog, before and after saving unchanged, did not let the user see that the bug was fixed). Keep it short and put the AC in the file name. A side-by-side before/after image, each side labelled "before" or "after", is the alternative when a video cannot be recorded.
- **The explanation goes next to the picture, not into it.** No title or caption band in the image: every viewer of the evidence (the side panel, the PR, the ticket comment) shows the caption next to it, and a band only repeats it and covers the page. Every image and video gets its caption in `evidence.md`, and its file name carries the ticket key and the AC (`gsd-1267-ac2-<what>.png`), so a downloaded or forwarded file still says where it belongs. The caption states:
  - what was done (steps, and the environment where it matters, e.g. "browser in UTC");
  - what the reader should see (the value or element to look at and what it must be);
  - for a before/after, which side is which.

  A project whose docs ask for the explanation inside the picture keeps a caption band.
- **Point with a callout.** When the reader has to look at one element, put a small speech bubble next to it, a few words long ("stays 14:00"), with its tail on the element: injected before the screenshot or recording (an absolutely positioned element placed from the target's bounding box via `page.evaluate`) and removed afterwards. In a video the bubble moves with the step. Images in the project's regression scripts get the same callout call, so the next run produces it too.
- **Language.** Captions and callouts are in the user's language (the language the user writes in) unless the project docs name another; the ticket comment that carries them follows the ticket's language.
- **No visual evidence is better than unclear evidence.** When the behaviour cannot be shown plainly in an image or a short video (a date that stays the same, an absent error, a backend effect), attach nothing to the ticket. The ticket comment then states in plain words what was checked, how, and that it works, and the text log stays in `evidence/`.
- **Text log** (request/response, command output) for everything without a visual — kept in `evidence/` for the PR and the reviewers, not for the ticket.
- Evidence that does not prove an AC is noise. Test data the verifier changes (e.g. a fixture row) is restored and the restoration verified.

**The walkthrough lives in the project, not in the run** (PIPELINE.md → *Verification has one layer*). The checks for the ACs were added to the project's regression scripts in Phase 6 or 7, with screenshot calls, and **this phase is their one run**: it is the gate for the scripted checks and the evidence at the same time; nobody ran them before. The verifier therefore does not write a script of its own — not in `evidence/`, not anywhere: a second script of the same checks costs as much as the first and is invisible to the next run. Its brief is:

1. Run the project's scripts **once, for the layers the change touches** (PIPELINE.md → *Verification has one layer*: a backend-only change runs the API walkthrough only; the UI walkthrough runs when the frontend or the rendered output changed; a script with a partial option runs only the affected walkthroughs), with their screenshot/output option pointed at `evidence/` (the project docs name the option; in a project whose scripts cannot save screenshots, add that option to the script — it is a project asset — rather than a separate walkthrough). Copy the run's log to `evidence/`. A red check is reported to the orchestrator with the failing output and is not retried: a code defect goes through `implement-build` Phase 7 to the package that owns the AC, a check defect (wrong selector, wrong expected value, an older check that does not know the new output) is corrected by the orchestrator and recorded in `tests.md`; afterwards only the affected part is re-run (the script's option to run one walkthrough or scope), and the whole script only when the project has no such option.
2. Map every AC to the check names and images that prove it, in `evidence.md`. A check that proves an AC is named after it in the script (Phase 6 rule); a UI AC without an image is a defect of the Phase 6/7 script work — add the screenshot call to the script, note it, and take the image in the partial re-run rather than by hand. If an AC has no check at all, say so and produce the evidence by hand (next step).
3. Add only what the scripts cannot show: a screenshot of a state the script does not visit, a request/response pair for an error case the script does not send, the proof that data the walkthrough created is gone again. Each such addition is one short log or image and a line in `evidence.md`; if it is a check worth keeping, it goes into the project's script for the next run, not into a run-local file.
4. Time box: when step 1 covers every AC, the phase is a run and a mapping — the script's own duration plus minutes, not an hour. Hand-made evidence gets **two attempts**; when the second fails, the verifier saves the textual proof it has (the accessibility snapshot, the response body) and reports what it could not prove rather than building tooling or hunting for a state it cannot reach (measured: five minutes chasing a screenshot whose textual proof was already on disk).

Values a re-run needs (ids, labels, names) live in the project's `expected.json` (or equivalent), so a later round that only changes values updates that file and re-runs the script without a new agent.

**Integrations that were not called for real** (PIPELINE.md ground rule 14). When an AC depends on an external service and the walkthrough reached it only through a fake server, a mock or a different provider (no key, no account), its verdict in `evidence.md` is `not verified live — <what was substituted>`, not `pass`, and `evidence.md` ends with an **Open risks** section listing each such integration and what a real call would have to show. The phase may complete with these open; they go to the user in Phase 10.

Verifier constraints: one walkthrough; **no full-suite run** (a "suite green" AC references the orchestrator's log from Phase 7/8); output written to a directory the project's test runner does not wipe, copied to `evidence/` immediately; no test data left behind, and the cleanup proven (a count or a GET before and after).

A failing AC goes back to `implement-build` Phase 7 with the evidence attached; record the loop, and re-run only the affected part of the scripts afterwards. The phase completes only when every AC in scope passes and every scripted check is green.

**Show the evidence to the user** right away, before the PR decision: list files with their AC. In Paco the werkplaats ticket shows them from `evidence.md` (PIPELINE.md → *Paco mode*): say in one line that the evidence is there, and open no page or viewer of your own; in another environment with a side panel, as a page there. Do not open them in a separate viewer such as Preview, which duplicates that view. Keep copies outside the state directory: a worktree is often removed right after the merge, and a re-verification overwrites files, both of which leave dead links while the user still wants to look and give feedback. Copy the evidence to `~/Documents/implement-evidence/<repo>/<slug>/<round>/` (`<round>` is `1` for the first verification, then the feedback round number; never overwrite an earlier round), show it from those copies, and without a side panel print the copies' paths as links. Name the folder to the user. Attaching the evidence to the ticket happens in `implement-deliver`.

Mark phase 9 `done` with timestamps; hand over to `implement-deliver`.
