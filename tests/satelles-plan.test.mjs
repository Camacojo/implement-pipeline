import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SKILLS = fileURLToPath(new URL('../skills/', import.meta.url));
const SCRIPT = join(SKILLS, 'implement/satelles.sh');
const USAGE = 'usage: satelles.sh early plan <file> --run <state dir> [--ronde <n>]\n';
const CHECKED = '{"status":"valid","kind":"plan","blocks":[{"key":"demo/technical/users","name":"Users","language":"en","files":[]}],"pending":[]}\n';
const RECORDED = '{"status":"recorded"}\n';

const FAKE = `
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../../../config.json', import.meta.url), 'utf8'));
const log = new URL('../../../calls.json', import.meta.url);
const argv = process.argv.slice(2);
const calls = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : [];
calls.push(argv);
writeFileSync(log, JSON.stringify(calls));
if (config.refuse) {
  process.stderr.write(config.refuse);
  process.exitCode = 1;
} else {
  process.stderr.write(config.stderr ?? '');
  process.stdout.write(argv.includes('--controleren') ? ${JSON.stringify(CHECKED)} : ${JSON.stringify(RECORDED)});
}
`;

let root;
let server;
let requests;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'satelles-plan-'));
  mkdirSync(join(root, 'satelles/src/extractor/cli'), { recursive: true });
  writeFileSync(join(root, 'satelles/src/extractor/cli/satelles.ts'), FAKE);
  mkdirSync(join(root, 'bin'));
  symlinkSync(process.execPath, join(root, 'bin/node'));
  mkdirSync(join(root, 'state'));
  configure({});
  requests = [];
  server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    response.end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(() => {
  server.close();
  rmSync(root, { recursive: true, force: true });
});

const configure = (config) => writeFileSync(join(root, 'satelles/config.json'), JSON.stringify(config));

const writePlan = (plan) => writeFileSync(join(root, 'plan.json'), JSON.stringify(plan));

const calls = () => (existsSync(join(root, 'satelles/calls.json')) ? JSON.parse(readFileSync(join(root, 'satelles/calls.json'), 'utf8')) : []);

function run(args, url = `http://127.0.0.1:${server.address().port}`) {
  const child = spawn('/bin/bash', [SCRIPT, ...args], {
    cwd: root,
    env: { HOME: root, PATH: `${join(root, 'bin')}:/usr/bin:/bin`, SATELLES_DIR: join(root, 'satelles'), SATELLES_URL: url },
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  return new Promise((resolve) => child.on('close', (status) => resolve({ status, stdout, stderr })));
}

const early = (...options) => run(['early', 'plan', 'plan.json', '--run', 'state', ...options]);

test('passes the touched blocks of a plan check on unchanged', async () => {
  writePlan({ files: [] });
  const result = await run(['check', 'plan', 'plan.json', '--run', 'state']);
  assert.deepEqual([result.status, result.stdout], [0, CHECKED]);
});

test('records a plan with sentences without asking the server', async () => {
  configure({ stderr: '- kept the stored plan\n' });
  for (const blocks of [[{ key: 'demo/technical/users', sentence: 'Looks up an address.' }], []]) {
    writePlan({ files: [], blocks });
    const result = await early('--round=2');
    assert.deepEqual(result, { status: 0, stdout: RECORDED, stderr: '- kept the stored plan\n' });
  }
  assert.deepEqual(calls()[0], ['artefact', 'plan', '--run', 'state', '--ronde', '2', '--vastleggen', 'plan.json']);
  assert.deepEqual(requests, []);
});

test('asks the server for the sentences of a plan without blocks', async () => {
  writePlan({ files: [] });
  const result = await early();
  assert.deepEqual([result.status, result.stdout], [0, RECORDED]);
  assert.match(result.stderr, /^plan sentences requested at /);
  assert.equal(requests.length, 1);
  assert.match(requests[0], /^POST \/api\/plan-read\?run=.*state$/);
});

test('goes on when the server does not answer', async () => {
  writePlan({ files: [] });
  const result = await run(['early', 'plan', 'plan.json', '--run', 'state'], 'http://127.0.0.1:1');
  assert.deepEqual([result.status, result.stdout], [0, RECORDED]);
  assert.match(result.stderr, /did not take the plan/);
});

test('passes a refusal on without asking the server', async () => {
  configure({ refuse: 'plan.json: refused\n' });
  writePlan({ files: [] });
  assert.deepEqual(await early(), { status: 1, stdout: '', stderr: 'plan.json: refused\n' });
  assert.deepEqual(requests, []);
});

test('refuses wrong use', async () => {
  const wrong = [
    ['early', 'plan'], ['early', 'plan', 'plan.json'], ['early', 'plan', '--run', 'state'],
    ['early', 'plan', 'plan.json', '--run', 'state', '--repo', '.'], ['early', 'plan', 'plan.json', '--run', 'state', '--maat', 'M'],
    ['early', 'plan', 'plan.json', '--run', 'state', '--ronde'],
  ];
  for (const args of wrong) {
    assert.deepEqual(await run(args), { status: 2, stdout: '', stderr: USAGE }, args.join(' '));
  }
  assert.deepEqual([calls(), requests], [[], []]);
});

test('the rules record the plan after its check and leave the server call to the helper', () => {
  const pipeline = readFileSync(join(SKILLS, 'implement/PIPELINE.md'), 'utf8');
  assert.match(pipeline, /^- \*\*Plan\*\* \(M and L\):.*\n(?: {2}.*\n)*? {2}3\. .*`satelles\.sh early plan /m);
  const rules = [pipeline, ...readdirSync(SKILLS).filter((name) => name.startsWith('implement'))
    .map((name) => join(SKILLS, name, 'SKILL.md')).filter(existsSync).map((file) => readFileSync(file, 'utf8'))];
  for (const text of rules) assert.doesNotMatch(text, /plan-sentences/);
  assert.doesNotMatch(readFileSync(join(SKILLS, 'implement-plan/SKILL.md'), 'utf8'), /record the plan|after the approval/i);
});
