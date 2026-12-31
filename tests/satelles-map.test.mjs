import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../skills/implement/satelles-map.mjs', import.meta.url));

let root;
let repo;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'satelles-map-'));
  repo = join(root, 'repo');
  mkdirSync(join(root, 'data'));
  mkdirSync(repo);
  spawnSync('git', ['init', '-q', repo]);
  writeFileSync(join(root, 'data/models.json'), JSON.stringify([{ name: 'other' }, { name: 'shop', remote: { slug: 'Acme/Shop' } }]));
  writeFileSync(join(root, 'data/shop.functional.model.json'), JSON.stringify({
    nodes: [
      { id: 'shop', depth: 0, name: 'Shop' },
      { id: 'cart', parent: 'shop', depth: 1, name: 'Cart', summary: 'What the\ncustomer buys.' },
      { id: 'cart.total', parent: 'cart', depth: 2, name: 'Total', summary: 'Adds up.', keyFiles: [{ path: 'src/total.js' }] },
      { id: 'cart.lines', parent: 'cart', depth: 2, name: 'Lines', summary: 'One per product.', sources: ['src/lines/*'] },
      { id: 'cart.lines.x', parent: 'cart.lines', depth: 3, name: 'Too deep' },
    ],
  }));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const origin = (url) => spawnSync('git', ['-C', repo, 'remote', 'add', 'origin', url]);
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

for (const url of ['git@github.com:acme/shop.git', 'https://github.com/Acme/shop', 'ssh://git@github.com/acme/shop.git']) {
  test(`prints the areas and blocks of the repository at ${url}`, () => {
    origin(url);
    const { status, stdout, stderr } = run(root, repo);
    assert.equal(status, 0, stderr);
    assert.equal(stdout, [
      '# Map of shop',
      '## Cart — What the customer buys.',
      '- Total — Adds up. [src/total.js]',
      '- Lines — One per product. [src/lines/*]',
      '',
    ].join('\n'));
  });
}

test('says so when Satelles has no map of the repository', () => {
  assert.equal(run(root, repo).status, 1);
  origin('git@github.com:acme/unknown.git');
  const { status, stdout, stderr } = run(root, repo);
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.match(stderr, /no map of/);
});
