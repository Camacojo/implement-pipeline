# implement-pipeline

A Claude Code plugin that turns a ticket or a description into a reviewed, verified pull request, in eleven phases with explicit user checkpoints and a resumable state directory.

| Skill | Phases |
|---|---|
| `implement` | orchestrates the six phase skills below in order |
| `implement-spec` | 0 project knowledge · 1 intake & triage · 2 specification · 3 design |
| `implement-plan` | 4 technical plan with interface contracts · 5 plan review + checkpoint |
| `implement-build` | 6 tests first (defects and known interfaces, developers start alongside) · 7 implementation + fast quality gates (suite, lint, types, the minute-long API script) |
| `implement-review` | 8 code review (fresh reviewers, max two rounds) |
| `implement-verify` | 9 the one run of the long regression scripts for the touched layers, with evidence per acceptance criterion |
| `implement-deliver` | 10 PR decision · 11 PR, ticket comment and status |
| `implement-feedback` | a feedback round (PR comments, test results) through the same pipeline |

The ground rules, the state directory contract, the size classes and the agent roster live in `skills/implement/PIPELINE.md`. Every phase skill can also be invoked on its own.

## Nothing project-specific lives here

The skills contain no conventions of any project. Everything they need (code style, language, branch names, PR format, test commands, review checklist, ticket workflow, how to run the app) is read from the project's own agent docs: `CLAUDE.md` / `AGENTS.md` at the project root and in sub-projects. Phase 0 checks those docs for twelve topics and proposes additions where they are missing, so the first run in a new project is mostly a documentation round.

## Install

As a plugin (updates via `/plugin update`):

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

## Dashboard

`node tools/dashboard/server.js` starts a local page on http://127.0.0.1:4680 that follows every run: phase track, agents with their latest output, files touched per step, and all documents of the run. See `tools/dashboard/README.md`.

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

- Claude Code with the Agent tool (the pipeline briefs fresh agents for planning, plan review, test authoring, development, code review and verification).
- Access to the ticket system where the project uses one (for example a Jira MCP server, `gh` for GitHub issues) and to the code host CLI (`gh` or `glab`) for pull requests and CI status.
- A way to drive the application for evidence: a Playwright MCP server or a local Playwright install for UIs, HTTP access for APIs.
- The project's local test environment as described in its docs.
- Optional: [Satelles](https://github.com/Camacojo/satelles). When it is installed (`SATELLES_DIR` or `satelles` on the PATH), the run records its intent, plan, file notes and review in Satelles' format so Satelles opens the PR without deriving them itself, and reads the user's judgments there back as feedback (`skills/implement/PIPELINE.md` → *Satelles*).

## State directory

Each run writes to `<project root>/.claude/implement/<slug>/` (spec, contracts, plan, tests, review, evidence, PR record). It is meant to stay out of git; the pipeline adds it to `.git/info/exclude` unless the project docs say the state is committed.
