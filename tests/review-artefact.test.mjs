import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const MODULE = new URL('../skills/implement/review-artefact.mjs', import.meta.url);
const SCRIPT = fileURLToPath(MODULE);
const NO_LIST = '$.findings: missing; must be an array of findings';

let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'review-artefact-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const node = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
const run = (...args) => node([SCRIPT, ...args]);
const linesOf = (text) => text.split('\n').filter(Boolean);
const write = (name, value) => writeFileSync(join(root, name), `${JSON.stringify(value, null, 2)}\n`);
const read = (name) => readFileSync(join(root, name), 'utf8');

// Imports in a process of its own, so that a main that runs on import fails one assertion instead of the file.
function withModule(body) {
  writeFileSync(
    join(root, 'harness.mjs'),
    `const m = await import(${JSON.stringify(MODULE.href)});\nprocess.stdout.write(JSON.stringify((${body})(m)) ?? 'null');\n`,
  );
  const result = node([join(root, 'harness.mjs')]);
  assert.equal(result.status, 0, `importing the module failed: ${result.stderr}`);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

function problemsOf(review) {
  return withModule(`(m) => m.problemsOf(${JSON.stringify(review)})`);
}

const finding = (slug, extra = {}) => ({
  slug,
  category: 'bug',
  title: `Title of ${slug}`,
  relation: 'introduced',
  codeRefs: [{ path: 'a.js', startLine: 1, endLine: 2 }],
  blocking: true,
  by: 'codex',
  ...extra,
});

const broken = () => [
  finding('a'),
  'text',
  { category: 'bug', codeRefs: [] },
  finding('a', { blocking: 'yes' }),
  null,
];

const PROBLEMS = [
  '$.findings[1]: must be an object',
  '$.findings[2].blocking: missing; finding ? needs true or false',
  '$.findings[2].codeRefs: missing; finding ? needs it',
  '$.findings[2].slug: missing; finding ? needs it',
  '$.findings[3].blocking: missing; finding a needs true or false',
  '$.findings[3].slug: a is used twice; must be unique',
  '$.findings[4]: must be an object',
];

test('runs nothing when imported', () => {
  assert.equal(withModule('() => 1'), 1);
});

test('exports the fields only the pipeline knows', () => {
  assert.deepEqual(withModule('(m) => m.PIPELINE_ONLY'), ['blocking', 'by', 'decision', 'round']);
});

test('lists every problem of a review', () => {
  assert.deepEqual(problemsOf({ findings: broken() }).sort(), PROBLEMS);
  assert.deepEqual(problemsOf({ findings: [{ slug: 'x', blocking: false, codeRefs: [{ path: 'a' }] }] }), [
    '$.findings[0].category: missing; finding x needs it',
  ]);
  assert.deepEqual(problemsOf({ findings: [finding('a'), finding('b', { blocking: false })] }), []);
});

test('gives only the missing list for a review without findings', () => {
  for (const review of [null, 'text', 3, [], {}, { findings: {} }]) {
    assert.deepEqual(problemsOf(review), [NO_LIST], JSON.stringify(review));
  }
});

test('keeps the place in review.json of every finding for Satelles', () => {
  const findings = [finding('a', { decision: 'no' }), finding('b', { resolved: { round: 1, commit: 'HEAD' } }), 'text', null, finding('c')];
  const got = withModule(`(m) => m.forSatelles(${JSON.stringify(findings)})`);
  const { blocking: _b, by: _y, ...b } = findings[1];
  const { blocking: _b2, by: _y2, ...c } = findings[4];
  assert.deepEqual(got, { findings: [b, c], index: [1, 4] });
});

test('reports every problem at once', () => {
  write('review.json', { findings: [...broken(), finding('h', { resolved: { round: 1, commit: 'HEAD' } })] });
  write('empty.json', { judgments: [], comments: [] });
  const before = read('review.json');
  const commands = [
    ['record', 'review.json', 'out.json', 'abc123'],
    ['md', 'review.json'],
    ['feedback', 'empty.json', 'empty.json', '7', 'review.json'],
  ];
  for (const args of commands) {
    const result = run(...args);
    assert.deepEqual(linesOf(result.stderr).sort(), PROBLEMS.map((p) => `review.json: ${p}`).sort(), args[0]);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
  }
  assert.equal(existsSync(join(root, 'out.json')), false);
  assert.equal(read('review.json'), before);
});

test('reports a review without findings', () => {
  write('review.json', {});
  for (const args of [['record', 'review.json', 'out.json'], ['md', 'review.json']]) {
    const result = run(...args);
    assert.deepEqual(linesOf(result.stderr), [`review.json: ${NO_LIST}`], args[0]);
    assert.equal(result.status, 1);
  }
});

test('records without pipeline fields and dismissed findings and fills in the sha', () => {
  write('review.json', {
    findings: [finding('a', { resolved: { round: 1, commit: 'HEAD' } }), finding('b', { decision: 'no' })],
  });
  const result = run('record', 'review.json', 'out.json', 'abc123');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '1 findings to record\n');
  const { blocking: _b, by: _y, ...a } = finding('a', { resolved: { round: 1, commit: 'abc123' } });
  assert.deepEqual(JSON.parse(read('out.json')), { findings: [a] });
  assert.equal(JSON.parse(read('review.json')).findings[0].resolved.commit, 'abc123');
});

test('leaves the intent part of the review out of what Satelles gets', () => {
  write('review.json', { intent: [{ ac: 'AC-1', covered: true, where: 'a.js' }], findings: [finding('a', { round: 2 })] });
  const result = run('record', 'review.json', 'out.json', 'abc123');
  assert.equal(result.status, 0, result.stderr);
  const recorded = JSON.parse(read('out.json'));
  assert.deepEqual(Object.keys(recorded), ['findings']);
  assert.equal('round' in recorded.findings[0], false);
});

test('keeps the intent part when it fills in the sha', () => {
  const intent = [{ ac: 'AC-1', covered: true, where: 'a.js' }];
  write('review.json', { intent, findings: [finding('a', { resolved: { round: 1, commit: 'HEAD' } })] });
  assert.equal(run('record', 'review.json', 'out.json', 'abc123').status, 0);
  assert.deepEqual(JSON.parse(read('review.json')).intent, intent);
});

test('reports an intent part it cannot read', () => {
  assert.deepEqual(problemsOf({ intent: {}, findings: [] }), ['$.intent: must be an array of { ac, covered, where }']);
  assert.deepEqual(problemsOf({ intent: [{ covered: 'yes' }], findings: [] }), [
    '$.intent[0].ac: missing',
    '$.intent[0].covered: missing; needs true or false',
  ]);
});

test('shows per criterion the coverage and per finding its part and round', () => {
  write('review.json', {
    intent: [{ ac: 'AC-1', covered: true, where: 'a.js:1' }, { ac: 'AC-2', covered: false }],
    findings: [finding('a', { category: 'intent', round: 2 })],
  });
  const { stdout } = run('md', 'review.json');
  assert.ok(stdout.includes('| AC-1 | yes | a.js:1 |\n| AC-2 | no |  |'), stdout);
  assert.ok(stdout.includes('| 1 | intent | 2 | blocking | codex | open |'), stdout);
});

test('leaves the intent table out when the review has none', () => {
  write('review.json', { findings: [finding('a')] });
  assert.equal(run('md', 'review.json').stdout.includes('On the intent'), false);
});

test('shows a good review as markdown, also when started through a symlink', () => {
  write('review.json', { findings: [finding('a')] });
  symlinkSync(SCRIPT, join(root, 'linked.mjs'));
  for (const script of [SCRIPT, join(root, 'linked.mjs')]) {
    const result = node([script, 'md', 'review.json']);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes('| 1 | code | 1 | blocking | codex | open | Title of a (a.js:1-2, introduced) | `bug\\|a.js\\|a` |'), result.stdout);
  }
});

test('joins the judgments of a change with the findings of the review', () => {
  write('review.json', { findings: [finding('a')] });
  write('judgments.json', { judgments: [{ scope: 'change-7', id: 'bug|a.js|a', kind: 'agree', at: '2026-01-02' }] });
  write('comments.json', { comments: [] });
  const result = run('feedback', 'judgments.json', 'comments.json', '7', 'review.json');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).judgments[0].title, 'Title of a');
});
