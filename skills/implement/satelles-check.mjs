#!/usr/bin/env node
// Checks one of the run's Satelles files without recording it (satelles.sh check; PIPELINE.md → Satelles).
//
//   satelles-check.mjs <cli> <intent|plan|review> <file> <artefact options…>
//
// A review is checked as a temporary copy in the form Satelles takes; its messages are translated back to the file.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { forSatelles, problemsOf } from './review-artefact.mjs';

const KINDS = ['intent', 'plan', 'review'];

const linesOf = (text) => (text ? text.replace(/\n$/, '').split('\n') : []);

function runSatelles(cli, kind, file, options) {
  const args = [cli, 'artefact', kind, '--controleren', file, ...options];
  const { status, signal, error, stdout, stderr } = spawnSync(process.execPath, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const err = linesOf(stderr);
  if (status === null) {
    return { code: 1, out: [], err: [...err, `satelles: the check did not finish (${error?.message ?? signal})`] };
  }
  if (status === 2 && err.includes('unknown option --controleren')) {
    return { code: 0, out: [], err: ['satelles: this Satelles cannot check yet; skipped (update the checkout)'] };
  }
  return { code: status, out: linesOf(stdout), err };
}

function translator(copy, file, index) {
  const ownIndex = (text) => text.replace(/\$\.findings\[(\d+)\]/g, (_, i) => `$.findings[${index[i] ?? i}]`);
  const line = (text) => (text.includes(copy) ? ownIndex(text).replaceAll(copy, () => file) : text);
  const statusLine = (text) => {
    if (!text.startsWith('{')) return line(text);
    const values = Object.entries(JSON.parse(text)).map(([key, value]) => {
      if (key === 'pending') return [key, value.map(ownIndex)];
      return [key, typeof value === 'string' ? line(value) : value];
    });
    return JSON.stringify(Object.fromEntries(values));
  };
  return { line, statusLine };
}

function checkReview(cli, file, options) {
  let review;
  try {
    review = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return { code: 1, out: [], err: [`${file}: not readable as JSON (${e.message})`] };
  }
  const own = problemsOf(review).map((reason) => `${file}: ${reason}`);
  if (!Array.isArray(review?.findings)) return { code: 1, out: [], err: own };

  const { findings, index } = forSatelles(review.findings);
  const dir = mkdtempSync(join(tmpdir(), 'satelles-check-'));
  try {
    const copy = join(dir, 'review.json');
    writeFileSync(copy, JSON.stringify({ findings }));
    const { code, out, err } = runSatelles(cli, 'review', copy, options);
    const { line, statusLine } = translator(copy, file, index);
    if (!own.length) return { code, out: out.map(statusLine), err: err.map(line) };
    const places = own.map((reason) => reason.slice(0, reason.indexOf(': ', file.length + 2) + 2));
    const others = err.map(line).filter((text) => !places.some((place) => text.startsWith(place)));
    return { code: 1, out: [], err: [...own, ...others] };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const [cli, kind, file, ...options] = process.argv.slice(2);
if (!KINDS.includes(kind) || !file || file.startsWith('-')) {
  process.stderr.write('usage: satelles.sh check <intent|plan|review> <file> <artefact options…>\n');
  process.exitCode = 2;
} else {
  const { code, out, err } = kind === 'review' ? checkReview(cli, file, options) : runSatelles(cli, kind, file, options);
  for (const text of out) process.stdout.write(`${text}\n`);
  for (const text of err) process.stderr.write(`${text}\n`);
  process.exitCode = code;
}
