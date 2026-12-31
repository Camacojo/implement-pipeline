import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const SKILLS = fileURLToPath(new URL('../skills/', import.meta.url));
const SHEETS = join(SKILLS, 'implement', 'providers');
const read = (...parts) => readFileSync(join(...parts), 'utf8');

const HEADINGS = ['Strengths', 'Roles', 'Actions', 'Practical'];
const NAMES = new RegExp([
  'claude', 'anthropic', 'codex', 'openai', 'chatgpt', 'gemini',
  'haiku', 'sonnet', 'opus', 'fable', 'luna', 'astra', 'terra', '\\bsol\\b', '\\bgpt-',
  'AskUserQuestion', 'SendMessage', 'TaskStop', 'WebSearch', 'WebFetch', 'run_in_background',
  'Agent tool', 'Agent call', 'Task tool', 'subagent', 'Skill tool', 'chrome', 'Artifact tool', 'isolation: worktree', 'mcp__', 'playwright',
  'general-purpose', '`Explore`', '`Plan`', '`Read`', 'built-in', '`frontend-design`',
  'implement-(?:builder|reviewer|verifier)', '/clear',
].join('|'), 'i');
// Names of files and folders that every provider reads.
const SHARED = /CLAUDE\.md|\.claude\/(?:implement|skills)\b/g;

const rules = () => [
  join('implement', 'PIPELINE.md'),
  ...readdirSync(SKILLS).filter((name) => name.startsWith('implement')).map((name) => join(name, 'SKILL.md')),
];
const providerNames = (text) => text.split('\n')
  .map((line, index) => [index + 1, line.replace(SHARED, '').match(NAMES)?.[0]])
  .filter(([, name]) => name)
  .map(([line, name]) => `${line}: ${name}`);
const withoutToolList = (text) => text.replace(/^allowed-tools:.*$/m, '');
const headings = (text) => [...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title);
const section = (text, title) => text.split(`\n## ${title}\n`)[1].split('\n## ')[0];
const rows = (text, title) => section(text, title).split('\n').filter((line) => line.startsWith('| '))
  .slice(1).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));

test('the rules name no model or tool of one provider', () => {
  const found = rules().flatMap((file) =>
    providerNames(withoutToolList(read(SKILLS, file))).map((hit) => `${file}:${hit}`));
  assert.deepEqual(found, []);
});

test('a provider name is recognised, a shared file name is not', () => {
  assert.deepEqual(providerNames('Read CLAUDE.md\nBrief it on `opus`\n.claude/implement/x\n~/.claude/agents'),
    ['2: opus', '4: claude']);
});

test('every sheet answers the same points in the same order', () => {
  const sheets = readdirSync(SHEETS).filter((name) => name.endsWith('.md'));
  assert.ok(sheets.includes('claude.md') && sheets.includes('codex.md'), sheets.join());
  const points = (text) => Object.fromEntries(
    ['Strengths', 'Roles', 'Actions'].map((title) => [title, rows(text, title).map(([first]) => first)]));
  const first = points(read(SHEETS, sheets[0]));
  assert.deepEqual(first.Strengths, ['light', 'standard', 'strong']);
  for (const sheet of sheets) {
    const text = read(SHEETS, sheet);
    assert.deepEqual(headings(text), HEADINGS, sheet);
    assert.deepEqual(points(text), first, sheet);
  }
});

test('no point on a sheet is left empty', () => {
  for (const sheet of readdirSync(SHEETS)) {
    for (const title of ['Strengths', 'Roles', 'Actions']) {
      for (const [point, how] of rows(read(SHEETS, sheet), title)) assert.ok(how, `${sheet}: ${point}`);
    }
  }
});

test('the rules refer to the actions by the names on the sheets', () => {
  const providers = section(read(SKILLS, 'implement', 'PIPELINE.md'), 'Providers');
  const line = providers.split('\n').find((text) => text.startsWith('- **Actions**'));
  const named = [...line.matchAll(/(?<!\*)\*([^*]+)\*(?!\*)/g)].map(([, action]) => action);
  assert.deepEqual(named, rows(read(SHEETS, 'claude.md'), 'Actions').map(([action]) => action));
});

test('the sheet of Claude holds every name the rules used before', () => {
  const sheet = read(SHEETS, 'claude.md');
  for (const name of ['haiku', 'sonnet', 'opus', 'fable', 'implement-builder', 'implement-reviewer', 'implement-verifier',
    'general-purpose', 'Explore', 'AskUserQuestion', 'SendMessage', 'TaskStop', 'isolation: worktree', 'run_in_background',
    'agent-watch.mjs', 'Playwright', 'WebSearch', 'WebFetch', 'code-review', 'Artifact', 'frontend-design', 'Claude in Chrome',
    '--motor codex']) {
    assert.ok(sheet.includes(name), name);
  }
});
