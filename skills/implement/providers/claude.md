# Provider sheet: Claude

How the rules in `../PIPELINE.md` are carried out in Claude Code. Only names and tools; what must happen is in the rules.

## Strengths

| Strength | Model |
|---|---|
| light | `haiku` |
| standard | `sonnet` |
| strong | `opus`, or the session's own model when that is stronger (`haiku` < `sonnet` < `opus` < `fable`) |

Pass it as the `model` parameter of the Agent tool. *The session's own model* = leave `model` out, only with a type that carries none itself (`implement-reviewer`).

## Roles

| Role | Who does it |
|---|---|
| Explorer | `implement-reviewer`; `Explore` when that is not installed |
| Designer | `general-purpose` |
| Planner | `implement-builder`, with `model` passed explicitly |
| Plan reviewer | `implement-reviewer` |
| Test author, script author | `implement-builder` |
| Developer | `implement-builder` |
| Code reviewer | `implement-reviewer` |
| Verifier | `implement-verifier` |

- **The types** are in `~/.claude/agents/implement-*.md`: `implement-builder` (read, edit, write, shell), `implement-reviewer` (read, shell, write its own file), `implement-verifier` (builder tools plus the Playwright browser tools). Not installed: `general-purpose`.
- `implement-builder` and `implement-verifier` carry `model: sonnet`, so a call without `model` runs on `sonnet`. `implement-reviewer` carries none and inherits the session's model.
- `Explore` and `Plan` are read-only: they cannot write a file and paste the document into their final message instead.
- A `general-purpose` agent starts at about 42k tokens before reading anything (every tool definition, the instructions of every MCP server, the skill list) and pays that on every call (measured over a week: 324 subagents, median 26 calls).

## Actions

| Action | How |
|---|---|
| Ask the user | `AskUserQuestion` |
| Brief an agent | Agent tool, one call per agent; parallel agents in the same message |
| Message an agent | `SendMessage`; it also resumes an agent that ended |
| Stop an agent | `TaskStop` |
| Own working copy | `isolation: worktree` on the Agent call |
| Run in the background | Bash with `run_in_background`; the notification wakes the conversation |
| Watch agents | `agent-watch.mjs` (*Practical*) |
| Drive the application | the Playwright MCP tools (`browser_*`) or a standalone Playwright script |
| Look up documentation | `WebSearch`, `WebFetch` |
| Broad code review | the built-in `code-review` skill, effort `medium` at M and `high` at L |
| Show a page | a mockup: an HTML page with the Artifact tool, made with the skill `design` or `frontend-design` when available; an address: Claude in Chrome |
| Load a skill | Skill tool |
| Fresh session | `/clear` or a new session |
| Second opinion | Satelles asks Codex: `--motor codex` |

## Practical

- **Start the watcher** in the background, and again after it exits while agents are still working: `node <directory of PIPELINE.md>/agent-watch.mjs <state dir> --wait`. When `node` is not found (exit 127), use an absolute path: `zsh -lc 'command -v node'`, the newest `~/.nvm/versions/node/*/bin/node`, or `/opt/homebrew/bin/node`. It reads the agents' transcripts under `~/.claude/projects/`.
- **An agent's report arrives twice**, as a message and as a notification.
- **Reading an image** with `Read` puts it in the conversation's context for good.
