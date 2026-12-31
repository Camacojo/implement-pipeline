import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../skills/implement/coverage-check.mjs', import.meta.url));
const SPEC = '# Spec\n\n- AC-1 Given a list\n- **AC-2** When it is empty\n2. AC-3b: a sub-criterion\n\nAn assumption about AC-9.\n';
const row = (id, extra = {}) => ({ id, evidence: 'test', step: 'Change the list', ...extra });

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'coverage-'));
  writeFileSync(join(dir, 'spec.md'), SPEC);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const coverage = (criteria) => writeFileSync(join(dir, 'coverage.json'), JSON.stringify({ criteria }));
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const problems = () => {
  const { status, stderr, stdout } = run(dir);
  assert.equal(status, 1, stdout);
  assert.equal(stdout, '');
  return stderr.trim().split('\n');
};

test('passes when every criterion has a step and evidence', () => {
  coverage([row('AC-1', { evidence: 'image' }), row('AC2'), row('ac-3b')]);
  const { status, stdout, stderr } = run(dir);
  assert.equal(status, 0, stderr);
  assert.equal(stdout, '3 criteria, each with a plan step and evidence\n');
});

test('lists every gap at once', () => {
  coverage([row('AC-1', { step: ' ' }), row('AC-2', { evidence: 'video' }), row('AC-2'), row('AC-9'), {}, null]);
  assert.deepEqual(problems(), [
    'AC-1: no plan step',
    'AC-2: evidence must be image or test',
    'AC-2: listed twice',
    'AC-9: not in spec.md',
    'coverage.json: $.criteria[4].id is missing or no AC id',
    'coverage.json: $.criteria[5].id is missing or no AC id',
    'AC-3b: not in coverage.json',
  ]);
});

test('does not pass without its files or without criteria', () => {
  assert.deepEqual(problems(), ['coverage.json: missing']);
  coverage({});
  assert.deepEqual(problems(), ['coverage.json: $.criteria is missing; must be an array']);
  writeFileSync(join(dir, 'spec.md'), '# Spec\n');
  coverage([]);
  assert.deepEqual(problems(), ['spec.md: no list item starts with an AC id']);
});

test('names a criterion outside a list, unless the list has it too', () => {
  writeFileSync(join(dir, 'spec.md'), `${SPEC}\n### AC-4 A heading\n| AC-5 | A row |\n**AC-6** A paragraph\nAC-7 A plain line\n| AC-1 | known |\n`);
  coverage([row('AC-1'), row('AC-2'), row('AC-3b')]);
  assert.deepEqual(problems(), [4, 5, 6, 7].map((n) => `spec.md: AC-${n} must be a list item`));
});

test('refuses wrong usage', () => {
  assert.equal(run().status, 2);
  assert.equal(run(dir, dir).status, 2);
});
