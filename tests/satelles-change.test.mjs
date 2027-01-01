import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '../skills/implement/satelles.sh');
const PR = 'https://github.com/o/r/pull/12';

/** Runs `satelles.sh change` against a server whose /open answers with this redirect. */
const change = async (location) => {
  const dir = mkdtempSync(join(tmpdir(), 'satelles-change-'));
  const cli = join(dir, 'src/extractor/cli');
  mkdirSync(cli, { recursive: true });
  writeFileSync(join(cli, 'satelles.ts'), '');
  writeFileSync(join(cli, 'change.ts'), 'console.log(process.argv.slice(2).join(" "));');
  const server = createServer((req, res) => res.writeHead(location ? 302 : 200, location ? { Location: location } : {}).end());
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const env = { ...process.env, SATELLES_DIR: dir, SATELLES_URL: `http://127.0.0.1:${server.address().port}` };
  try {
    return await new Promise((done) => execFile('bash', [SCRIPT, 'change', PR], { env }, (error, stdout, stderr) => done({ code: error?.code ?? 0, stdout: stdout.trim(), stderr })));
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
};

test('change finds the project behind a redirect to the review page', async () => {
  const run = await change('/review?project=my-app&number=12');
  assert.deepEqual([run.code, run.stdout], [0, 'my-app 12 --model']);
});

test('change finds the project behind a redirect to the map', async () => {
  const run = await change('/#my-app@12/functional');
  assert.deepEqual([run.code, run.stdout], [0, 'my-app 12 --model']);
});

test('change says so when no single project has the PR', async () => {
  for (const location of [null, '/review?url=x', '/#my-app']) {
    const run = await change(location);
    assert.equal(run.code, 1);
    assert.match(run.stderr, /no single project/);
  }
});
