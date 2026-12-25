import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../skills/implement/satelles.sh', import.meta.url));
const USAGE = 'usage: satelles.sh check <intent|plan|review> <file> <artefact options…>';
const SKIPPED = 'satelles: this Satelles cannot check yet; skipped (update the checkout)';
const OPTIONS = ['--repo', '.', '--base', 'main', '--bedoeling', 'intent.json'];

const FAKE = `
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../../../config.json', import.meta.url), 'utf8'));
const log = new URL('../../../calls.json', import.meta.url);
const argv = process.argv.slice(2);
const file = argv[argv.indexOf('--controleren') + 1];
const calls = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : [];
calls.push({ argv, file, content: existsSync(file) ? readFileSync(file, 'utf8') : null });
writeFileSync(log, JSON.stringify(calls));
process.stdout.write((config.stdout ?? '').replaceAll('{file}', file));
process.stderr.write((config.stderr ?? '').replaceAll('{file}', file));
if (config.kill) process.kill(process.pid, 'SIGKILL');
process.exitCode = config.code ?? 0;
`;

let root;
let fake;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'satelles-check-'));
  fake = join(root, 'satelles');
  mkdirSync(join(fake, 'src/extractor/cli'), { recursive: true });
  writeFileSync(join(fake, 'src/extractor/cli/satelles.ts'), FAKE);
  mkdirSync(join(root, 'bin'));
  symlinkSync(process.execPath, join(root, 'bin/node'));
  configure({});
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function configure(config) {
  writeFileSync(join(fake, 'config.json'), JSON.stringify(config));
}

// A bare environment: the machine's own `satelles` on the PATH or in HOME stays out of reach.
function run(args, env = { SATELLES_DIR: fake }) {
  return spawnSync('/bin/bash', [SCRIPT, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { HOME: root, PATH: `${join(root, 'bin')}:/usr/bin:/bin`, ...env },
  });
}

const calls = () => (existsSync(join(fake, 'calls.json')) ? JSON.parse(readFileSync(join(fake, 'calls.json'), 'utf8')) : []);
const linesOf = (text) => text.split('\n').filter(Boolean);

const finding = (slug, extra = {}) => ({
  slug,
  category: 'bug',
  title: `Title of ${slug}`,
  codeRefs: [{ path: 'a.js', startLine: 1, endLine: 2 }],
  blocking: true,
  by: 'codex',
  ...extra,
});

const dismissed = (slug) => finding(slug, { decision: 'not worth it' });

function writeReview(findings) {
  const text = `${JSON.stringify({ round: 1, findings }, null, 4)}\n`;
  writeFileSync(join(root, 'review.json'), text);
  return text;
}

const checkReview = () => run(['check', 'review', 'review.json', ...OPTIONS]);

test('refuses wrong usage', () => {
  for (const args of [['check'], ['check', 'intent'], ['check', 'notes', 'notes.json'], ['check', 'nonsense', 'x.json']]) {
    const result = run(args);
    assert.deepEqual(linesOf(result.stderr), [USAGE], args.join(' '));
    assert.equal(result.status, 2);
  }
  assert.deepEqual(calls(), []);
});

test('asks Satelles to check an intent and a plan and passes on what it says', () => {
  const line = '{"status":"valid","kind":"intent","file":"intent.json","pending":[]}\n';
  configure({ stdout: line });
  const good = run(['check', 'intent', 'intent.json', '--spec', 'spec.md', '--repo', '.', '--base', 'main']);
  assert.equal(good.status, 0, good.stderr);
  assert.equal(good.stdout, line);
  assert.deepEqual(calls()[0].argv, ['artefact', 'intent', '--controleren', 'intent.json', '--spec', 'spec.md', '--repo', '.', '--base', 'main']);

  configure({ stderr: 'plan.json: $.files[0].quote: not found\nplan.json: $.base.quote: not found\n', code: 1 });
  const bad = run(['check', 'plan', 'plan.json', '--run', 'state dir']);
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, '');
  assert.equal(bad.stderr, 'plan.json: $.files[0].quote: not found\nplan.json: $.base.quote: not found\n');
  assert.deepEqual(calls()[1].argv, ['artefact', 'plan', '--controleren', 'plan.json', '--run', 'state dir']);
});

test('drops pipeline fields and dismissed findings and leaves review.json alone', () => {
  const before = writeReview([
    finding('first', { resolved: { round: 1, commit: 'HEAD' } }),
    dismissed('second'),
    finding('third', { blocking: false }),
  ]);
  configure({ stdout: '{"status":"valid","kind":"review","file":"{file}","pending":[]}\n' });
  const result = checkReview();
  assert.equal(result.status, 0, result.stderr);
  const [call] = calls();
  assert.deepEqual(call.argv, ['artefact', 'review', '--controleren', call.file, ...OPTIONS]);
  const { blocking: _b, by: _y, ...first } = finding('first', { resolved: { round: 1, commit: 'HEAD' } });
  const { blocking: _b3, by: _y3, ...third } = finding('third');
  assert.deepEqual(JSON.parse(call.content), { findings: [first, third] });
  assert.equal(readFileSync(join(root, 'review.json'), 'utf8'), before);
  assert.notEqual(call.file, 'review.json');
  assert.equal(existsSync(call.file), false, 'the temporary copy is gone');
});

test('points at review.json and its own index', () => {
  writeReview([dismissed('a'), finding('b'), dismissed('c'), finding('d')]);
  configure({
    stderr: [
      'migrated $.findings[0] of the store',
      '{file}: $.findings[0].title: missing; must be a string',
      '{file}: $.findings[1].intentRefs[0].ac: AC-8 is not an acceptance criterion of the intent; finding d; must be one of AC-1',
      '- not checkable yet: {file}: $.findings[1].resolved.commit: HEAD stands for a commit still to be made; recording needs its sha',
      '',
    ].join('\n'),
    code: 1,
  });
  const result = checkReview();
  assert.deepEqual(linesOf(result.stderr), [
    'migrated $.findings[0] of the store',
    'review.json: $.findings[1].title: missing; must be a string',
    'review.json: $.findings[3].intentRefs[0].ac: AC-8 is not an acceptance criterion of the intent; finding d; must be one of AC-1',
    '- not checkable yet: review.json: $.findings[3].resolved.commit: HEAD stands for a commit still to be made; recording needs its sha',
  ]);
  assert.equal(result.status, 1);
  assert.ok(!result.stderr.includes(calls()[0].file), 'the name of the copy never shows');
  assert.equal(existsSync(calls()[0].file), false, 'the temporary copy is gone');
});

test('maps the file and the pending places of the JSON line to review.json', () => {
  writeReview([dismissed('a'), finding('b'), dismissed('c'), finding('d')]);
  const pending = (i) => `$.findings[${i}].resolved.commit: HEAD stands for a commit still to be made; recording needs its sha`;
  const line = (file, places) => ({ status: 'pending', kind: 'review', file, repo: 'x', base: 'b', head: null, pending: places.map(pending) });
  configure({
    stdout: `${JSON.stringify(line('{file}', [0, 1]))}\n`,
    stderr: `- not checkable yet: {file}: ${pending(0)}\n- not checkable yet: {file}: ${pending(1)}\n`,
  });
  const result = checkReview();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), line('review.json', [1, 3]));
  assert.deepEqual(linesOf(result.stderr), [1, 3].map((i) => `- not checkable yet: review.json: ${pending(i)}`));
});

test('puts its own reasons first and lets them win at the same place', () => {
  const noCategory = finding('b');
  delete noCategory.category;
  const noBlocking = finding('d');
  delete noBlocking.blocking;
  writeReview([dismissed('a'), noCategory, 'text', noBlocking]);
  configure({
    stderr: '{file}: $.findings[0].category: missing; must be a string\n{file}: $.findings[1].title: missing; must be a string\n',
    code: 1,
  });
  const result = checkReview();
  const lines = linesOf(result.stderr);
  assert.deepEqual(lines.slice(0, 3).sort(), [
    'review.json: $.findings[1].category: missing; finding b needs it',
    'review.json: $.findings[2]: must be an object',
    'review.json: $.findings[3].blocking: missing; finding d needs true or false',
  ]);
  assert.deepEqual(lines.slice(3), ['review.json: $.findings[3].title: missing; must be a string']);
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(calls()[0].content).findings.length, 2);
});

test('fails on its own reasons even when Satelles accepts the review', () => {
  writeReview([finding('a'), finding('a')]);
  configure({ stdout: '{"status":"valid","kind":"review","file":"{file}","pending":[]}\n' });
  const result = checkReview();
  assert.deepEqual(linesOf(result.stderr), ['review.json: $.findings[1].slug: a is used twice; must be unique']);
  assert.equal(result.stdout, '');
  assert.equal(result.status, 1);
});

test('does not start Satelles without a findings list', () => {
  writeFileSync(join(root, 'review.json'), '{}');
  const result = checkReview();
  assert.deepEqual(linesOf(result.stderr), ['review.json: $.findings: missing; must be an array of findings']);
  assert.equal(result.status, 1);
  assert.deepEqual(calls(), []);
});

test('does not start Satelles on a review it cannot read as JSON', () => {
  writeFileSync(join(root, 'review.json'), '{ nope');
  for (const file of ['review.json', 'absent.json']) {
    const result = run(['check', 'review', file, ...OPTIONS]);
    assert.ok(result.stderr.startsWith(`${file}: not readable as JSON (`), result.stderr);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
  }
  assert.deepEqual(calls(), []);
});

test('goes on with an older Satelles', () => {
  configure({ stderr: 'migrated 3 artefacts\nunknown option --controleren\nusage: satelles artefact …\n', code: 2 });
  writeReview([finding('a')]);
  for (const result of [run(['check', 'intent', 'intent.json', '--repo', '.', '--base', 'main']), checkReview()]) {
    assert.ok(linesOf(result.stderr).includes(SKIPPED), result.stderr);
    assert.equal(result.stdout, '');
    assert.equal(result.status, 0);
  }
  assert.equal(existsSync(calls()[1].file), false, 'the temporary copy is gone');
});

test('keeps its own review checks with an older Satelles', () => {
  configure({ stderr: 'unknown option --controleren\n', code: 2 });
  writeReview([finding('a'), finding('a')]);
  const result = checkReview();
  assert.ok(linesOf(result.stderr).includes('review.json: $.findings[1].slug: a is used twice; must be unique'), result.stderr);
  assert.ok(linesOf(result.stderr).includes(SKIPPED), result.stderr);
  assert.equal(result.status, 1);
});

test('passes on any other usage error', () => {
  configure({ stderr: '--spec is only for intent\nunknown option --controlerenx\n', code: 2 });
  const result = run(['check', 'plan', 'plan.json', '--spec', 'spec.md']);
  assert.equal(result.stderr, '--spec is only for intent\nunknown option --controlerenx\n');
  assert.equal(result.status, 2);
});

test('does not pass when Satelles is killed', () => {
  configure({ kill: true });
  writeReview([finding('a')]);
  for (const result of [run(['check', 'plan', 'plan.json', '--run', 'x']), checkReview()]) {
    assert.ok(linesOf(result.stderr).includes('satelles: the check did not finish (SIGKILL)'), result.stderr);
    assert.equal(result.status, 1);
  }
  assert.equal(existsSync(calls()[1].file), false, 'the temporary copy is gone');
});

test('exits 3 without Satelles', () => {
  for (const env of [{}, { SATELLES_DIR: join(root, 'bin') }]) {
    const result = run(['check', 'intent', 'intent.json', '--repo', '.', '--base', 'main'], env);
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /^satelles: (not installed|.* has no artefact command)/);
  }
});
