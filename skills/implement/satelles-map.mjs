#!/usr/bin/env node
// Prints the architecture map Satelles has of a repository, short enough for a planner's brief (satelles.sh map).
//
//   satelles-map.mjs <Satelles home> <repo>
//
// Exit 1: Satelles has no map of this repository.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const AREA = 1;
const BLOCK = 2;

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

function slugOf(repo) {
  const { stdout } = spawnSync('git', ['-C', repo, 'remote', 'get-url', 'origin'], { encoding: 'utf8' });
  const url = (stdout ?? '').trim().replace(/\/$/, '').replace(/\.git$/, '');
  return (/^(?:\w+:\/\/[^/]+\/|[^/]+?:)(.+)$/.exec(url)?.[1] ?? '').toLowerCase();
}

const line = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

function mapLines(nodes) {
  const lines = [];
  const childrenOf = (id, depth) => nodes.filter((n) => n.parent === id && n.depth === depth);
  for (const area of nodes.filter((n) => n.depth === AREA)) {
    lines.push(`## ${line(area.name)} — ${line(area.summary)}`);
    for (const block of childrenOf(area.id, BLOCK)) {
      const files = (block.keyFiles ?? []).map((f) => f.path);
      const where = files.length ? files : (block.sources ?? []).slice(0, 5);
      lines.push(`- ${line(block.name)} — ${line(block.summary)}${where.length ? ` [${where.join(', ')}]` : ''}`);
    }
  }
  return lines;
}

const [home, repo, ...rest] = process.argv.slice(2);
if (!home || !repo || rest.length) {
  process.stderr.write('usage: satelles-map.mjs <Satelles home> <repo>\n');
  process.exitCode = 2;
} else {
  const slug = slugOf(repo);
  const models = readJson(join(home, 'data/models.json'));
  const name = slug && Array.isArray(models) ? models.find((m) => m?.remote?.slug?.toLowerCase() === slug)?.name : null;
  const nodes = name ? readJson(join(home, `data/${name}.functional.model.json`))?.nodes : null;
  const lines = nodes ? mapLines(Object.values(nodes)) : [];
  if (lines.length) {
    process.stdout.write(`# Map of ${name}\n${lines.join('\n')}\n`);
  } else {
    process.stderr.write(`satelles: no map of ${repo}\n`);
    process.exitCode = 1;
  }
}
