#!/usr/bin/env node
// Records the run's intent or review in Satelles before there is a diff, and links it to the diff of a commit
// (satelles.sh early, satelles.sh link; PIPELINE.md → Satelles).
//
//   satelles-run.mjs early <cli> <intent|review> <file> --run <state dir> --repo <repo> --base <ref> [--taal <code>] [--ronde <n>] [--maat <size>]
//   satelles-run.mjs link  <cli> <intent|review> <file> <the same options> --head <ref>
//
// A Satelles from before this: `early` skips, `link` records the file for the diff.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FLAGS = { '--size': '--maat', '--round': '--ronde', '--language': '--taal' };
const KNOWN = ['--run', '--repo', '--base', '--head', '--taal', '--ronde', '--maat'];
const OLDER = ['missing --head', 'unknown option --koppelen'];

class Stop extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const usage = (cmd) => new Stop(2, `usage: satelles.sh ${cmd} <intent|review> <file> --run <state dir> --repo <repo> --base <ref>${cmd === 'link' ? ' --head <ref>' : ''} [--taal <code>] [--ronde <n>] [--maat <size>]`);

function sizeOf(value) {
  if (/^(s(-.*)?|xs.*)$/i.test(value)) return 'S';
  if (/^[ml]$/i.test(value)) return value.toUpperCase();
  throw new Stop(2, `satelles: unknown size ${value}: S, M or L`);
}

function optionsOf(cmd, argv) {
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    const [name, ...joined] = argv[i].split('=');
    const flag = FLAGS[name] ?? name;
    const value = joined.length ? joined.join('=') : argv[++i];
    if (!KNOWN.includes(flag) || !value) throw usage(cmd);
    options[flag] = flag === '--maat' ? sizeOf(value) : value;
  }
  const needed = ['--run', '--repo', '--base', ...(cmd === 'link' ? ['--head'] : [])];
  if (needed.some((flag) => !options[flag]) || (cmd === 'early' && options['--head'])) throw usage(cmd);
  return options;
}

const argsOf = (options, flags) => flags.flatMap((flag) => (options[flag] ? [flag, options[flag]] : []));

function spawn(command, args) {
  const { status, signal, error, stdout, stderr } = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (status === null) throw new Stop(1, `${stderr ?? ''}satelles: ${args[0]} did not finish (${error?.message ?? signal})`);
  return { code: status, out: stdout, err: stderr };
}

const isOlder = ({ code, err }) => code === 2 && err.split('\n').some((line) => OLDER.includes(line));

function commitOf(options) {
  const { code, out } = spawn('git', ['-C', options['--repo'], 'rev-parse', '--verify', `${options['--head']}^{commit}`]);
  if (code) throw new Stop(1, `satelles: ${options['--head']} is no commit in ${options['--repo']}`);
  return out.trim();
}

/** The file as Satelles takes it; with `sha`, a fix resolved in HEAD gets that commit, also in the review file itself. */
function recordable(kind, file, sha) {
  if (kind === 'intent') return file;
  const out = join(dirname(file), 'review.record.json');
  const made = spawn(process.execPath, [join(HERE, 'review-artefact.mjs'), ...(sha ? ['record', file, out, sha] : ['draft', file, out])]);
  if (made.code) throw new Stop(1, made.err.trimEnd());
  return out;
}

function main([cmd, cli, kind, file, ...rest]) {
  if (!['intent', 'review'].includes(kind) || !file || file.startsWith('-')) throw usage(cmd);
  const options = optionsOf(cmd, rest);
  const satelles = (...args) => spawn(process.execPath, [cli, 'artefact', kind, ...args]);
  const sha = cmd === 'link' ? commitOf(options) : undefined;
  const stamp = ['--taal', '--ronde', ...(kind === 'review' ? ['--maat'] : [])];
  const recorded = satelles(...argsOf(options, ['--repo', '--base', '--run', ...stamp]), '--vastleggen', recordable(kind, file, sha));
  if (cmd === 'early') {
    return isOlder(recorded) ? { code: 0, out: '', err: 'satelles: this Satelles records only with a diff; skipped until the link (update the checkout)\n' } : recorded;
  }
  if (recorded.code && !isOlder(recorded)) return recorded;
  const linked = recorded.code ? recorded : satelles(...argsOf(options, ['--repo', '--base']), '--head', sha, '--koppelen', options['--run']);
  if (!isOlder(linked)) return linked;
  const direct = argsOf({ ...options, '--head': sha }, ['--repo', '--base', '--head', '--run', ...stamp]);
  const helper = join(HERE, 'satelles.sh');
  return spawn('/bin/bash', kind === 'review' ? [helper, 'review', file, ...direct] : [helper, 'artefact', 'intent', ...direct, '--vastleggen', file]);
}

try {
  const { code, out, err } = main(process.argv.slice(2));
  process.stdout.write(out);
  process.stderr.write(err);
  process.exitCode = code;
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  process.stderr.write(`${e.message}\n`);
  process.exitCode = e.code;
}
