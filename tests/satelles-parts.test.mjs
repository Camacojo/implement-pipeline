import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../skills/implement/satelles.sh', import.meta.url));
const PIPELINE = fileURLToPath(new URL('../skills/implement/PIPELINE.md', import.meta.url));

// `config.json`: what this Satelles answers; `calls.json`: what it was asked.
const FAKE = `
import { readFileSync, writeFileSync } from 'node:fs';
const { status = 0, stdout = '', stderr = '' } = JSON.parse(readFileSync(new URL('../../../config.json', import.meta.url), 'utf8'));
const argv = process.argv.slice(2);
const at = argv.indexOf('--vastleggen');
writeFileSync(new URL('../../../calls.json', import.meta.url), JSON.stringify({ argv, content: at < 0 ? null : JSON.parse(readFileSync(argv[at + 1], 'utf8')) }));
process.stdout.write(stdout);
process.stderr.write(stderr);
process.exitCode = status;
`;

const OPTIONS = ['--repo', 'my repo', '--base=origin/main', '--head', 'HEAD'];

let root;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'satelles-parts-'));
  mkdirSync(join(root, 'satelles/src/extractor/cli'), { recursive: true });
  writeFileSync(join(root, 'satelles/src/extractor/cli/satelles.ts'), FAKE);
  mkdirSync(join(root, 'bin'));
  symlinkSync(process.execPath, join(root, 'bin/node'));
  configure({});
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function configure(config) {
  writeFileSync(join(root, 'satelles/config.json'), JSON.stringify(config));
}

const run = (args, env = {}) => spawnSync('/bin/bash', [SCRIPT, ...args], {
  cwd: root,
  encoding: 'utf8',
  env: { HOME: root, PATH: `${join(root, 'bin')}:/usr/bin:/bin`, SATELLES_DIR: join(root, 'satelles'), ...env },
});

const call = () => JSON.parse(readFileSync(join(root, 'satelles/calls.json'), 'utf8'));

test('prints the parts of a diff for the pipeline', () => {
  const stdout = '{"kind":"parts","perspectives":[]}\n';
  configure({ stdout });
  const result = run(['parts', ...OPTIONS]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, stdout);
  assert.equal(result.stderr, '');
  assert.deepEqual(call().argv, ['artefact', 'parts', ...OPTIONS]);
});

test('passes a refusal on, and says an older Satelles has no parts', () => {
  for (const [status, stderr] of [[1, 'cannot read the parts: no model\n'], [2, 'missing --base\nusage: satelles artefact …\n']]) {
    configure({ status, stderr });
    const result = run(['parts', ...OPTIONS]);
    assert.deepEqual([result.status, result.stdout, result.stderr], [status, '', stderr]);
  }

  configure({ status: 2, stderr: 'unknown kind parts\nusage: satelles artefact …\n' });
  const older = run(['parts', ...OPTIONS]);
  assert.deepEqual(
    [older.status, older.stdout, older.stderr],
    [3, '', `satelles: ${join(root, 'satelles')} has no parts command (update the Satelles checkout)\n`],
  );

  rmSync(join(root, 'satelles/calls.json'));
  const none = run(['parts', ...OPTIONS], { SATELLES_DIR: join(root, 'nowhere') });
  assert.equal(none.status, 3);
  assert.equal(none.stdout, '');
  assert.match(none.stderr, /^satelles: /);
  assert.equal(existsSync(join(root, 'satelles/calls.json')), false);
});

test('records notes with parts unchanged', () => {
  const notes = { files: [], parts: [{ perspective: 'functional', id: 'billing.tax', note: 'Added the low rate' }] };
  writeFileSync(join(root, 'notes.json'), JSON.stringify(notes));
  const args = ['artefact', 'notes', ...OPTIONS, '--vastleggen', 'notes.json'];
  const result = run(args);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(call(), { argv: args, content: notes });
});

test('tells the run to record the parts after the model update and to go on without them', () => {
  const section = readFileSync(PIPELINE, 'utf8').split(/^## /m).find((part) => part.startsWith('Satelles\n'));
  const lines = section.split('\n');
  const projection = lines.findIndex((line) => line.startsWith('| 11,') && line.includes('projection in the background'));
  assert.match(lines[projection + 1], /^\| 11, when that projection has ended .*satelles\.sh parts/);
  const start = lines.findIndex((line) => line.startsWith('- **Part notes**'));
  assert.match(lines[start], /after `satelles\.sh change` has ended/);
  const end = lines.findIndex((line, i) => i > start && line.startsWith('- '));
  assert.match(lines.slice(start, end).join('\n'), /Exit 1, 2 or 3: no part notes, .*go on/);
});
