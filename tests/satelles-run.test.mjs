import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../skills/implement/satelles.sh', import.meta.url));

// `config.json`: per option in the call the answer of this Satelles; without one it succeeds.
const FAKE = `
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../../../config.json', import.meta.url), 'utf8'));
const log = new URL('../../../calls.json', import.meta.url);
const argv = process.argv.slice(2);
const at = argv.indexOf('--vastleggen');
const calls = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : [];
calls.push({ argv, content: at < 0 ? null : JSON.parse(readFileSync(argv[at + 1], 'utf8')) });
writeFileSync(log, JSON.stringify(calls));
const problem = config.older && (argv.includes('--koppelen') ? 'unknown option --koppelen' : argv.includes('--head') ? null : 'missing --head');
if (problem) {
  process.stderr.write(problem + '\\nusage: satelles artefact …\\n');
  process.exitCode = 2;
} else if (config.refuse && argv.includes(config.refuse)) {
  process.stderr.write('refused\\n');
  process.exitCode = 1;
} else process.stdout.write('{"status":"' + (argv.includes('--koppelen') ? 'linked' : 'recorded') + '"}\\n');
`;

const OPTIONS = ['--run', 'state', '--repo', '.', '--base', 'main', '--taal', 'nl'];

let root;
let sha;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'satelles-run-'));
  mkdirSync(join(root, 'satelles/src/extractor/cli'), { recursive: true });
  writeFileSync(join(root, 'satelles/src/extractor/cli/satelles.ts'), FAKE);
  mkdirSync(join(root, 'bin'));
  symlinkSync(process.execPath, join(root, 'bin/node'));
  configure({});
  const git = (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'start');
  sha = git('rev-parse', 'HEAD');
  writeFileSync(join(root, 'intent.json'), '{"intended":"Goal"}');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function configure(config) {
  writeFileSync(join(root, 'satelles/config.json'), JSON.stringify(config));
}

const run = (...args) => spawnSync('/bin/bash', [SCRIPT, ...args], {
  cwd: root,
  encoding: 'utf8',
  env: { HOME: root, PATH: `${join(root, 'bin')}:/usr/bin:/bin`, SATELLES_DIR: join(root, 'satelles') },
});

const calls = () => (existsSync(join(root, 'satelles/calls.json')) ? JSON.parse(readFileSync(join(root, 'satelles/calls.json'), 'utf8')) : []);

const finding = (slug, extra = {}) => ({
  slug, category: 'bugs', title: slug, codeRefs: [{ path: 'a.js', startLine: 1, endLine: 2 }], blocking: true, by: 'checklist', ...extra,
});
const writeReview = (...findings) => writeFileSync(join(root, 'review.json'), JSON.stringify({ findings }));
const fixed = () => finding('fixed', { resolved: { round: 1, commit: 'HEAD' } });

test('records an intent for the run without a commit', () => {
  const result = run('early', 'intent', 'intent.json', ...OPTIONS, '--ronde', '2', '--maat', 'M');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '{"status":"recorded"}\n');
  assert.deepEqual(calls().map((c) => c.argv), [
    ['artefact', 'intent', '--repo', '.', '--base', 'main', '--run', 'state', '--taal', 'nl', '--ronde', '2', '--vastleggen', 'intent.json'],
  ]);
});

test('records the review points Satelles takes and leaves the commit of a fix open', () => {
  writeReview(fixed(), finding('dismissed', { decision: 'fine' }), finding('open'));
  const result = run('early', 'review', 'review.json', ...OPTIONS, '--maat', 'S-presentational');
  assert.equal(result.status, 0, result.stderr);
  const [call] = calls();
  assert.deepEqual(call.content.findings.map((f) => [f.slug, f.resolved?.commit, 'blocking' in f]), [['fixed', 'HEAD', false], ['open', undefined, false]]);
  assert.equal(call.argv[call.argv.indexOf('--maat') + 1], 'S');
  assert.match(readFileSync(join(root, 'review.json'), 'utf8'), /"HEAD"/);
});

test('links the latest file to the diff of the commit and names that commit in the review file', () => {
  writeReview(fixed());
  const result = run('link', 'review', 'review.json', ...OPTIONS, '--head', 'HEAD');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '{"status":"linked"}\n');
  const [recorded, linked] = calls();
  assert.equal(recorded.content.findings[0].resolved.commit, sha);
  assert.ok(!recorded.argv.includes('--head'));
  assert.deepEqual(linked.argv, ['artefact', 'review', '--repo', '.', '--base', 'main', '--head', sha, '--koppelen', 'state']);
  assert.equal(JSON.parse(readFileSync(join(root, 'review.json'), 'utf8')).findings[0].resolved.commit, sha);
});

test('skips the early record with an older Satelles and lets the link record for the diff', () => {
  configure({ older: true });
  writeReview(fixed());
  for (const kind of ['intent', 'review']) {
    const early = run('early', kind, `${kind}.json`, ...OPTIONS);
    assert.deepEqual([early.status, early.stdout], [0, '']);
    assert.match(early.stderr, /^satelles: this Satelles records only with a diff; skipped until the link/);
    const link = run('link', kind, `${kind}.json`, ...OPTIONS, '--head', 'HEAD', '--maat', 'M');
    assert.deepEqual([link.status, link.stdout, link.stderr.includes('usage')], [0, '{"status":"recorded"}\n', false], link.stderr);
    const last = calls().at(-1);
    assert.deepEqual([last.argv[1], last.argv[last.argv.indexOf('--head') + 1], last.argv[last.argv.indexOf('--run') + 1]], [kind, sha, 'state']);
  }
  assert.equal(calls().at(-1).content.findings[0].resolved.commit, sha);
});

test('passes a refusal on, and does not link what was not recorded', () => {
  configure({ refuse: '--vastleggen' });
  const result = run('link', 'intent', 'intent.json', ...OPTIONS, '--head', 'HEAD');
  assert.deepEqual([result.status, result.stderr, calls().length], [1, 'refused\n', 1]);
  writeReview({ slug: 'bare' });
  const review = run('early', 'review', 'review.json', ...OPTIONS);
  assert.equal(review.status, 1);
  assert.match(review.stderr, /\$\.findings\[0\]\.category: missing/);
});

test('refuses wrong use and an unknown commit', () => {
  const wrong = [
    ['early', 'notes', 'notes.json', ...OPTIONS], ['early', 'intent'], ['early', 'intent', 'intent.json', ...OPTIONS, '--head', 'HEAD'],
    ['link', 'intent', 'intent.json', ...OPTIONS], ['early', 'intent', 'intent.json', '--repo', '.', '--base', 'main'], ['early', 'intent', 'intent.json', ...OPTIONS, '--pr', '1'],
  ];
  for (const args of wrong) {
    const result = run(...args);
    assert.equal(result.status, 2, args.join(' '));
    assert.match(result.stderr, new RegExp(`^usage: satelles.sh ${args[0]} <intent\\|review>`));
  }
  assert.match(run('early', 'intent', 'intent.json', ...OPTIONS, '--maat', 'XL').stderr, /unknown size XL/);
  const gone = run('link', 'intent', 'intent.json', ...OPTIONS, '--head', 'nope');
  assert.deepEqual([gone.status, gone.stderr], [1, 'satelles: nope is no commit in .\n']);
  assert.deepEqual(calls(), []);
});
