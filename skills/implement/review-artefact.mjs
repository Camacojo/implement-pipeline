#!/usr/bin/env node
// The pipeline's phase-8 review file (satelles/review.json) and its views (PIPELINE.md → Satelles).
//
//   review-artefact.mjs record <review.json> <out> [sha]  the findings Satelles takes: without the pipeline-only fields;
//                                                    a resolved commit "HEAD" becomes sha, also in review.json
//   review-artefact.mjs md <review.json>             review.md as a view of the file
//   review-artefact.mjs feedback <judgments.json> <comments.json> <number> [review.json] [--since <date>]
//                                                    the user's judgments and comments in Satelles on one change
import { readFileSync, writeFileSync } from 'node:fs';

const PIPELINE_ONLY = ['blocking', 'by', 'decision'];

const fail = (message) => {
  process.stderr.write(`review-artefact: ${message}\n`);
  process.exit(1);
};

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`${file}: ${e.message}`);
  }
};

const idOf = (f) => `${f.category}|${f.codeRefs?.[0]?.path ?? ''}|${f.slug}`;

function findingsOf(file) {
  const review = readJson(file);
  if (!Array.isArray(review.findings)) fail(`${file}: no findings array`);
  const seen = new Set();
  for (const f of review.findings) {
    if (!f.slug || !f.category || !f.codeRefs?.length) fail(`${file}: finding ${f.slug ?? '?'} lacks slug, category or code ref`);
    if (seen.has(f.slug)) fail(`${file}: slug ${f.slug} occurs twice`);
    seen.add(f.slug);
    if (typeof f.blocking !== 'boolean') fail(`${file}: finding ${f.slug} has no blocking true|false`);
  }
  return review.findings;
}

function record(input, out, sha) {
  const all = findingsOf(input);
  const pending = all.filter((f) => f.resolved?.commit === 'HEAD');
  if (pending.length && !sha) fail(`${input}: resolved commit HEAD needs the head sha`);
  if (pending.length) {
    for (const f of pending) f.resolved.commit = sha;
    writeFileSync(input, `${JSON.stringify({ ...readJson(input), findings: all }, null, 2)}\n`);
  }
  const findings = all
    .filter((f) => !f.decision)
    .map((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !PIPELINE_ONLY.includes(k))));
  writeFileSync(out, `${JSON.stringify({ findings }, null, 2)}\n`);
  process.stdout.write(`${findings.length} findings to record\n`);
}

const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');

function status(f) {
  if (f.decision) return `dismissed by decision: ${f.decision}`;
  if (f.resolved) return `resolved in round ${f.resolved.round} (${String(f.resolved.commit).slice(0, 8)})`;
  return 'open';
}

function md(input) {
  const findings = findingsOf(input);
  const lines = [
    '# Review',
    '',
    `View of \`satelles/review.json\`; edit that file, not this one.`,
    '',
    '| # | Id | Blocking | By | Status | Finding |',
    '|---|---|---|---|---|---|',
    ...findings.map((f, i) => {
      const ref = f.codeRefs[0];
      const where = `${ref.path}:${ref.startLine}${ref.endLine !== ref.startLine ? `-${ref.endLine}` : ''}`;
      return `| ${i + 1} | \`${cell(idOf(f))}\` | ${f.blocking ? 'yes' : 'no'} | ${cell(f.by)} | ${cell(status(f))} | ${cell(f.title)} (${cell(where)}, ${f.relation}) |`;
    }),
  ];
  const open = findings.filter((f) => !f.resolved && !f.decision);
  lines.push('', `${findings.length} findings: ${findings.length - open.length} closed, ${open.filter((f) => f.blocking).length} blocking open, ${open.filter((f) => !f.blocking).length} non-blocking open.`);
  process.stdout.write(`${lines.join('\n')}\n`);
}

function feedback(judgmentsFile, commentsFile, number, reviewFile, since) {
  const scope = `change-${number}`;
  const from = since ? Date.parse(since) : -Infinity;
  if (Number.isNaN(from)) fail(`--since ${since} is no date`);
  const newer = (x) => Date.parse(x.at) > from;
  const byId = new Map((reviewFile ? findingsOf(reviewFile) : []).map((f) => [idOf(f), f]));
  const judgments = (readJson(judgmentsFile).judgments ?? [])
    .filter((j) => j.scope === scope && newer(j))
    .map((j) => {
      const f = byId.get(j.id);
      return { id: j.id, kind: j.kind, note: j.note, at: j.at, ...(f ? { title: f.title, blocking: f.blocking, resolved: f.resolved } : { ours: false }) };
    });
  const comments = (readJson(commentsFile).comments ?? []).filter(newer).map((c) => ({ path: c.path, line: c.line?.no, side: c.line?.side, text: c.text, at: c.at }));
  process.stdout.write(`${JSON.stringify({ change: Number(number), judgments, comments }, null, 2)}\n`);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'record' && (args.length === 2 || args.length === 3)) record(...args);
else if (cmd === 'md' && args.length === 1) md(...args);
else if (cmd === 'feedback' && args.length >= 3) {
  const at = args.indexOf('--since');
  const since = at >= 0 ? args.splice(at, 2)[1] : undefined;
  if (args.length > 4 || (at >= 0 && !since)) fail('usage: feedback <judgments.json> <comments.json> <number> [review.json] [--since <date>]');
  feedback(args[0], args[1], args[2], args[3], since);
}
else {
  process.stderr.write('usage: review-artefact.mjs record <review.json> <out> [sha] | md <review.json> | feedback <judgments.json> <comments.json> <number> [review.json] [--since <date>]\n');
  process.exit(2);
}
