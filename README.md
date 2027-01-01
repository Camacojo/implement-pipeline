# implement-pipeline

Skills for coding agents that turn a ticket or a description into a reviewed, verified pull request, in twelve phases with explicit user checkpoints and a resumable state directory. Build, review, evidence and pull request are one round; a run has at most two, and after that the user decides per open point.

| Skill | Phases |
|---|---|
| `implement` | orchestrates the six phase skills below in order |
| `implement-spec` | 0 project knowledge · 1 intake & triage · 2 specification · 3 design |
| `implement-plan` | 4 technical plan with interface contracts · 5 plan review, coverage check + checkpoint |
| `implement-build` | 6 tests first (defects and known interfaces, developers start alongside) · 7 implementation + fast quality gates |
| `implement-review` | 8 review, first on the intent, then on the code (nobody for small visible work, otherwise fresh reviewers) |
| `implement-verify` | 9 evidence that fits each acceptance criterion: images for a visible change, the test result for logic |
| `implement-deliver` | 10 pull request, inside the round · 11 heavy checks on the last commit, ticket comment and status, what remains after the merge |
| `implement-feedback` | round 2: PR comments and test results through the same pipeline |

The ground rules, the rounds, the state directory contract (what tooling can read from a run: *What the run records*), the size classes and the agent roster live in `skills/implement/PIPELINE.md`. They name no model or tool. Every phase skill can also be invoked on its own.

## Nothing project-specific lives here

The skills contain no conventions of any project. Everything they need (code style, language, branch names, PR format, test commands, review checklist, ticket workflow, how to run the app) is read from the project's own agent docs: `CLAUDE.md` / `AGENTS.md` at the project root and in sub-projects. Phase 0 checks those docs for twelve topics and proposes additions where they are missing, so the first run in a new project is mostly a documentation round.

## One set of rules, a sheet per provider

The rules say what must happen, by which role and at which strength (light, standard, strong). Which model and which tool that is stands on one short sheet per provider in `skills/implement/providers/`:

| | Claude | Codex |
|---|---|---|
| Planning, building, evidence | a fresh agent per role | the conversation itself |
| Plan review | a fresh agent | the conversation itself, recorded as not independent |
| Code review | a fresh agent | a new session with only the brief |
| Long work | in the background | waited for in the turn |

A new provider is one new file with the same points; `tests/providers.test.mjs` checks that every sheet answers all of them and that the rules name no provider.

## Your own projects and those of others

Every repository counts as a **client** project: you approve the specification and the plan, and you merge. Name the repositories that are yours alone in your own global agent instructions, not in the repository; there a yes to building also covers the PR and the merge. See *Project kind* in `skills/implement/PIPELINE.md`.

## Install

In Claude Code, as a plugin (updates via `/plugin update`):

```
/plugin marketplace add Camacojo/implement-pipeline
/plugin install implement@implement-pipeline
```

Plugin skills are namespaced, so the slash commands become `/implement:implement`, `/implement:implement-review` and so on. Natural language ("implement ABC-123", "review this PR against the project guidelines") triggers them without the prefix.

Alternatively, as plain personal skills (short `/implement` names, updates via `git pull`):

```
git clone https://github.com/Camacojo/implement-pipeline.git ~/implement-pipeline
for d in ~/implement-pipeline/skills/*; do ln -s "$d" ~/.claude/skills/$(basename "$d"); done
```

Do not install both ways at once.

In Codex: link the same folders into `~/.codex/skills/`.

## Dashboard

`node tools/dashboard/server.js` starts a local page on http://127.0.0.1:4680 that follows every run: phase track, agents with their latest output, files touched per step, and all documents of the run. It reads agents and files from Claude Code's transcripts; a run on another provider shows its phases and documents only. See `tools/dashboard/README.md`.

## Tests

`node --test tests/*.test.mjs` tests the helper scripts of `skills/implement/` (Node 24 or newer, no dependencies, no Satelles needed).

## Versions

Releases are git tags `vX.Y.Z` with a matching version in `.claude-plugin/plugin.json` and a section in
`CHANGELOG.md`. A minor version may change the state directory contract, the phase table or the agent
roster; a patch version only fixes or clarifies. Plugin installs pick up a new version with
`/plugin update`; the symlink install follows `main`, check out a tag to pin a version.

To release: describe the changes under "Unreleased" in `CHANGELOG.md`, commit, then run
`tools/release.sh 1.2.0`. The script dates the changelog section, sets the version in both manifests,
commits, tags, pushes and creates the GitHub release. Plugin users only receive changes when the
version string in the manifests changes, so pushing commits alone reaches nobody but the symlink installs.

## What the pipeline expects from the environment

- A coding agent with a sheet in `skills/implement/providers/`: Claude Code or Codex. Fresh agents for planning, plan review, test authoring, development, code review and verification are used where the provider has them.
- Access to the ticket system where the project uses one (for example a Jira MCP server, `gh` for GitHub issues) and to the code host CLI (`gh` or `glab`) for pull requests and CI status.
- A way to drive the application for evidence: browser tools (a Playwright MCP server or a local Playwright install) for UIs, HTTP access for APIs.
- The project's local test environment as described in its docs.
- Optional: [Satelles](https://github.com/Camacojo/satelles). When it is installed (`SATELLES_DIR` or `satelles` on the PATH), the run records its intent, plan, file and part notes and review in Satelles' format so Satelles opens the PR without deriving them itself, and reads the user's judgments there back as feedback (`skills/implement/PIPELINE.md` → *Satelles*).

## State directory

Each run writes to `<project root>/.claude/implement/<slug>/` (spec, coverage, contracts, plan, tests, review, evidence, PR record). It is meant to stay out of git; the pipeline adds it to `.git/info/exclude` unless the project docs say the state is committed.
