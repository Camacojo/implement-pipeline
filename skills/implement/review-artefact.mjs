#!/usr/bin/env node
// The pipeline's phase-8 review file (satelles/review.json) and its views (PIPELINE.md → Satelles).
//
//   review-artefact.mjs record <review.json> <out> [sha]  the findings Satelles takes: without the pipeline-only fields;
//                                                    a resolved commit "HEAD" becomes sha, also in review.json
//   review-artefact.mjs draft <review.json> <out>   the same before that commit: HEAD stays
//   review-artefact.mjs md <review.json>             review.md as a view of the file
//   review-artefact.mjs feedback <judgments.json> <comments.json> <number> [review.json] [--since <date>]
//                                                    the user's judgments and comments in Satelles on one change
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const PIPELINE_ONLY = ['blocking', 'by', 'decision', 'round'];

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

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

const idOf = (f) => `${f.category}|${f.codeRefs?.[0]?.path ?? ''}|${f.slug}`;

function intentProblems(intent) {
  if (!Array.isArray(intent)) return ['$.intent: must be an array of { ac, covered, where }'];
  return intent.flatMap((row, i) => [
    ...(row?.ac ? [] : [`$.intent[${i}].ac: missing`]),
    ...(typeof row?.covered === 'boolean' ? [] : [`$.intent[${i}].covered: missing; needs true or false`]),
  ]);
}

export function problemsOf(review) {
  if (!Array.isArray(review?.findings)) return ['$.findings: missing; must be an array of findings'];
  const problems = [];
  const seen = new Set();
  review.findings.forEach((f, i) => {
    const at = `$.findings[${i}]`;
    if (!isObject(f)) {
      problems.push(`${at}: must be an object`);
      return;
    }
    const name = f.slug || '?';
    const needed = { slug: f.slug, category: f.category, codeRefs: f.codeRefs?.length };
    for (const [field, value] of Object.entries(needed)) {
      if (!value) problems.push(`${at}.${field}: missing; finding ${name} needs it`);
    }
    if (f.slug && seen.has(f.slug)) problems.push(`${at}.slug: ${f.slug} is used twice; must be unique`);
    seen.add(f.slug);
    if (typeof f.blocking !== 'boolean') problems.push(`${at}.blocking: missing; finding ${name} needs true or false`);
  });
  if (review.intent !== undefined) problems.push(...intentProblems(review.intent));
  return problems;
}

/** The findings Satelles takes; index[i] is the place of findings[i] in the review file. */
export function forSatelles(findings) {
  const index = [...findings.keys()].filter((i) => isObject(findings[i]) && !findings[i].decision);
  const taken = index.map((i) => Object.fromEntries(Object.entries(findings[i]).filter(([k]) => !PIPELINE_ONLY.includes(k))));
  return { findings: taken, index };
}

function findingsOf(file) {
  const review = readJson(file);
  const problems = problemsOf(review);
  if (problems.length) {
    for (const problem of problems) process.stderr.write(`${file}: ${problem}\n`);
    process.exit(1);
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
  writeFindings(all, out);
}

function writeFindings(all, out) {
  const { findings } = forSatelles(all);
  writeFileSync(out, `${JSON.stringify({ findings }, null, 2)}\n`);
  process.stdout.write(`${findings.length} findings to record\n`);
}

const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');

function status(f) {
  if (f.decision) return `dismissed by decision: ${f.decision}`;
  if (f.resolved) return `resolved in round ${f.resolved.round} (${String(f.resolved.commit).slice(0, 8)})`;
  return 'open';
}

/** The intent part of the review holds the findings of category intent, the code part all others. */
const partOf = (f) => (f.category === 'intent' ? 'intent' : 'code');

const intentLines = (intent) => [
  '## On the intent',
  '',
  '| AC | Covered | Where |',
  '|---|---|---|',
  ...intent.map((row) => `| ${cell(row.ac)} | ${row.covered ? 'yes' : 'no'} | ${cell(row.where)} |`),
  '',
];

function md(input) {
  const findings = findingsOf(input);
  const intent = readJson(input).intent ?? [];
  const lines = [
    '# Review',
    '',
    `View of \`satelles/review.json\`; edit that file, not this one.`,
    '',
    ...(intent.length ? intentLines(intent) : []),
    '## Findings',
    '',
    '| # | Part | Round | Severity | By | Status | Finding | Id |',
    '|---|---|---|---|---|---|---|---|',
    ...findings.map((f, i) => {
      const ref = f.codeRefs[0];
      const where = `${ref.path}:${ref.startLine}${ref.endLine !== ref.startLine ? `-${ref.endLine}` : ''}`;
      return `| ${i + 1} | ${partOf(f)} | ${f.round ?? 1} | ${f.blocking ? 'blocking' : 'non-blocking'} | ${cell(f.by)} | ${cell(status(f))} | ${cell(f.title)} (${cell(where)}, ${f.relation}) | \`${cell(idOf(f))}\` |`;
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

function main([cmd, ...args]) {
  if (cmd === 'record' && (args.length === 2 || args.length === 3)) record(...args);
  else if (cmd === 'draft' && args.length === 2) writeFindings(findingsOf(args[0]), args[1]);
  else if (cmd === 'md' && args.length === 1) md(...args);
  else if (cmd === 'feedback' && args.length >= 3) {
    const at = args.indexOf('--since');
    const since = at >= 0 ? args.splice(at, 2)[1] : undefined;
    if (args.length > 4 || (at >= 0 && !since)) fail('usage: feedback <judgments.json> <comments.json> <number> [review.json] [--since <date>]');
    feedback(args[0], args[1], args[2], args[3], since);
  } else {
    process.stderr.write('usage: review-artefact.mjs record <review.json> <out> [sha] | draft <review.json> <out> | md <review.json> | feedback <judgments.json> <comments.json> <number> [review.json] [--since <date>]\n');
    process.exit(2);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
