# Provider sheet: Codex

How the rules in `../PIPELINE.md` are carried out in Codex. Only names and tools; what must happen is in the rules.

## Strengths

| Strength | Model |
|---|---|
| light | Luna (`gpt-<version>-luna`) |
| standard | Sol (`gpt-<version>-sol`) |
| strong | Astra (`gpt-<version>-astra`), or the session's own model when that is stronger (Luna < Sol < Astra) |

The conversation does most roles itself, so the model it runs on counts for all of them: a run of size S starts on standard, M and L on strong. The phase does not change it. A new session (`codex exec`) takes the model of the user's configuration, not that of the conversation: always name it with `-m` and the full id, the highest version of the family in `codex debug models`.

## Roles

| Role | Who does it |
|---|---|
| Explorer | the conversation itself |
| Designer | the conversation itself |
| Planner | the conversation itself |
| Plan reviewer | the conversation itself, with the checklist of `implement-plan` Phase 5 against the written plan; the outcome goes to `plan-review.md` and the note of row 5 says `not independent` |
| Test author, script author | the conversation itself |
| Developer | the conversation itself |
| Code reviewer | **independent**, never the conversation that built it: a new session with only the brief, `codex exec --sandbox read-only -o <state dir>/review-<party>.md - < <brief file>`, with `-m` on a model at least as strong as the builder's. It writes nothing: its final message is the report, as JSON when the review goes to Satelles |
| Verifier | the conversation itself |

Roles the conversation does itself run one after the other, in the order of the phases, and write the same files. Codex's own subagents are not used: untested in this pipeline.

## Actions

| Action | How |
|---|---|
| Ask the user | the question tool of the session; without one, end the turn with the question as text |
| Brief an agent | not available: do the role yourself (*Roles*) |
| Message an agent | not applicable |
| Stop an agent | not applicable |
| Own working copy | not needed: one package at a time in the run's own worktree |
| Run in the background | not available, nothing wakes the conversation: wait for the result in the turn, with a limit, and do not end the turn before it is there |
| Watch agents | not applicable; no watcher |
| Drive the application | the browser tools of the session, otherwise a Playwright script of the project |
| Look up documentation | the web search of the session; switched off: name the choice as an open risk |
| Broad code review | `codex exec review --base <base branch> -m <model> -o <file>`, a session of its own; in round 2 with `--uncommitted`, before the round is committed. It comes next to the code reviewer, not in its place |
| Show a page | a mockup: an HTML file, its path in the message; an address: the link in the message |
| Load a skill | read its `SKILL.md`: the user's skills in `~/.codex/skills/` and `~/.claude/skills/`, the project's in `.claude/skills/` |
| Fresh session | `/new` or a new session |
| Second opinion | not available: Satelles' second opinion is Codex itself |

## Practical

- **The sandbox** blocks a second session (the code reviewer), writes to `.git`, the network and a local server, until the user allows the step or the environment has a tool of its own for it. In `codex exec` nobody can allow it: build and prove, leave row 8 `in-progress` with the reason, and hand over. No way around the sandbox, and no review of your own in its place.
- **`AGENTS.md`** is loaded by itself, `CLAUDE.md` is not: read it.
