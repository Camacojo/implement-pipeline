#!/usr/bin/env node
// Checks before the build that every acceptance criterion has a plan step and an evidence kind
// (PIPELINE.md → What the run records).
//
//   coverage-check.mjs <state dir>      compares <state dir>/coverage.json with the criteria in <state dir>/spec.md
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const EVIDENCE = ['image', 'test'];
const CRITERION = /^\s*(?:[-*]|\d+[.)])\s+\**\s*AC-?\s?(\d+[a-z]?)\b/i;

const MISPLACED = /^\s*(?:#+|\||\*\*)\s*\**\s*(AC-?\s?\d+[a-z]?)\b/i;

const normalised = (id) => /^\s*AC-?\s?(\d+[a-z]?)\s*$/i.exec(id)?.[1].toLowerCase();

const read = (dir, name, problems) => {
  try {
    return readFileSync(join(dir, name), 'utf8');
  } catch {
    problems.push(`${name}: missing`);
    return null;
  }
};

function rowsOf(text, problems) {
  try {
    const rows = JSON.parse(text)?.criteria;
    if (Array.isArray(rows)) return rows;
    problems.push('coverage.json: $.criteria is missing; must be an array');
  } catch (e) {
    problems.push(`coverage.json: ${e.message}`);
  }
  return null;
}

function check(dir) {
  const problems = [];
  const spec = read(dir, 'spec.md', problems);
  const text = read(dir, 'coverage.json', problems);
  const rows = text === null ? null : rowsOf(text, problems);
  const wanted = new Set((spec ?? '').split('\n').map((line) => CRITERION.exec(line)?.[1].toLowerCase()).filter(Boolean));
  for (const line of (spec ?? '').split('\n')) {
    const id = normalised(MISPLACED.exec(line)?.[1] ?? '');
    if (id && !wanted.has(id)) problems.push(`spec.md: AC-${id} must be a list item`);
  }
  if (spec !== null && !wanted.size) problems.push('spec.md: no list item starts with an AC id');
  if (spec === null || !rows) return { problems, count: 0 };

  const seen = new Set();
  rows.forEach((row, i) => {
    const id = normalised(String(row?.id ?? ''));
    if (!id) {
      problems.push(`coverage.json: $.criteria[${i}].id is missing or no AC id`);
      return;
    }
    if (seen.has(id)) problems.push(`AC-${id}: listed twice`);
    seen.add(id);
    if (!wanted.has(id)) problems.push(`AC-${id}: not in spec.md`);
    if (typeof row.step !== 'string' || !row.step.trim()) problems.push(`AC-${id}: no plan step`);
    if (!EVIDENCE.includes(row.evidence)) problems.push(`AC-${id}: evidence must be ${EVIDENCE.join(' or ')}`);
  });
  for (const id of wanted) if (!seen.has(id)) problems.push(`AC-${id}: not in coverage.json`);
  return { problems, count: wanted.size };
}

const args = process.argv.slice(2);
if (args.length !== 1) {
  process.stderr.write('usage: coverage-check.mjs <state dir>\n');
  process.exitCode = 2;
} else {
  const { problems, count } = check(args[0]);
  if (problems.length) {
    process.stderr.write(`${problems.join('\n')}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`${count} criteria, each with a plan step and evidence\n`);
  }
}
