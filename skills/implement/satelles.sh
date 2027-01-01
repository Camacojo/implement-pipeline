#!/usr/bin/env bash
# Thin wrapper around Satelles' `satelles artefact` CLI for the implement pipeline (PIPELINE.md → Satelles).
# Exit 3 means: no usable Satelles on this machine; the caller carries on without it.
#
#   satelles.sh dir                              print the Satelles checkout
#   satelles.sh artefact <kind> <options…>       run `satelles artefact … --vastleggen <file>` (docs/artefacts.md of Satelles)
#   satelles.sh artefact review <options…> --motor codex [--pr <n>]  Codex's second opinion on the stored review (waits)
#   satelles.sh parts --repo <repo> --base <ref> --head <ref>  print the parts of the map the diff touches, for the part
#                                                notes (an older Satelles: exit 3)
#   satelles.sh check <intent|plan|review> <file> <options…>  check a file without recording it (satelles-check.mjs)
#   satelles.sh map <repo>                       print the architecture map of a repository for the planner (satelles-map.mjs)
#   satelles.sh early <intent|plan|review> <file> <options…>  record it for the run, before there is a diff; again after every change
#                                                (plan: --run and --ronde only; asks for the block sentences it lacks)
#   satelles.sh link <intent|review> <file> <options…> --head <ref>  record the latest file and link it to the diff of that
#                                                commit (satelles-run.mjs; an older Satelles records it for the diff)
#   satelles.sh plan-sentences <state dir>       ask the running server to derive the plan's block sentences
#   satelles.sh review <review.json> <options…> [--maat <size>]  record the pipeline's review file (review-artefact.mjs record,
#                                                then artefact review); the size lets Satelles start its second opinion at M and L
#   satelles.sh review-md <review.json>          print review.md as a view of the review file
#   satelles.sh feedback <PR/MR url> [review.json] [--sinds <date>]  the user's judgments and comments in Satelles on that change
#   satelles.sh change <PR/MR url>               project the PR and update the head model (minutes; run in background)
#
# SATELLES_DIR names the checkout; without it a `satelles` on the PATH (npm link) is used.
# SATELLES_URL is the server (default http://localhost:4600). SATELLES_HOME is passed on as set.
set -u

none() { echo "satelles: $1" >&2; exit 3; }

find_dir() {
  if [ -n "${SATELLES_DIR:-}" ]; then
    printf '%s\n' "${SATELLES_DIR/#\~/$HOME}"
    return
  fi
  local bin
  bin=$(command -v satelles 2>/dev/null) || return 1
  bin=$(realpath "$bin" 2>/dev/null) || return 1
  (cd "$(dirname "$bin")/../../.." && pwd)
}

node_ok() { [ -x "$1" ] && [ "$("$1" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 24 ]; }

find_node() {
  local n
  n=$(command -v node 2>/dev/null) && node_ok "$n" && { echo "$n"; return; }
  for n in $(ls -d "$HOME"/.nvm/versions/node/v*/bin/node 2>/dev/null | sort -rV) /opt/homebrew/bin/node /usr/local/bin/node; do
    node_ok "$n" && { echo "$n"; return; }
  done
  return 1
}

DIR=$(find_dir) || none "not installed (set SATELLES_DIR or npm link satelles)"
[ -f "$DIR/src/extractor/cli/satelles.ts" ] || none "$DIR has no artefact command (update the Satelles checkout)"
NODE=$(find_node) || none "no node 24 or newer found"
URL=${SATELLES_URL:-http://localhost:4600}
HERE=$(cd "$(dirname "$0")" && pwd)

# Sets PROJECT and NUMBER from the server's /open redirect for a PR/MR url.
change_of() {
  local enc to found
  enc=$("$NODE" -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1")
  to=$(curl -sS -m 10 -o /dev/null -w '%{redirect_url}' "$URL/open?url=$enc") \
    || { echo "satelles: no server at $URL" >&2; exit 1; }
  # /review?project=<id>&number=<n>, or /#<id>@<n>… for a project without a model and from an older Satelles.
  found=$("$NODE" -e '
    const to = URL.canParse(process.argv[1]) ? new URL(process.argv[1]) : null;
    const old = /^#([^@]+)@(\d+)/.exec(to?.hash ?? "");
    const project = to?.searchParams.get("project") ?? old?.[1];
    const number = to?.searchParams.get("number") ?? old?.[2];
    if (project && /^\d+$/.test(number ?? "")) process.stdout.write(`${number} ${project}`);
  ' "$to")
  NUMBER=${found%% *}
  PROJECT=${found#* }
  if [ -z "$found" ]; then
    echo "satelles: no single project at $URL for $1" >&2
    exit 1
  fi
}

cmd=${1:-}
[ $# -gt 0 ] && shift
case "$cmd" in
  dir)
    echo "$DIR"
    ;;
  artefact)
    if [ "${1:-}" = review ]; then
      # Only Codex's second opinion: it reads the stored review and records nothing.
      case " $* " in
        *" --motor codex "* | *" --motor=codex "* | *" --engine codex "* | *" --engine=codex "*)
          exec "$NODE" "$DIR/src/extractor/cli/satelles.ts" artefact "$@" ;;
      esac
      echo "satelles: record the review with satelles.sh review <review.json> …" >&2
      exit 2
    fi
    # Without a file to record, Satelles would derive the artefact with its own Claude jobs.
    case " $* " in
      *" --vastleggen "* | *" --vastleggen="* | *" --record "* | *" --record="*) ;;
      *) echo "satelles: artefact needs --vastleggen <file>; the pipeline only records" >&2; exit 2 ;;
    esac
    exec "$NODE" "$DIR/src/extractor/cli/satelles.ts" artefact "$@"
    ;;
  parts)
    err=$(mktemp)
    "$NODE" "$DIR/src/extractor/cli/satelles.ts" artefact parts "$@" 2>"$err"
    rc=$?
    if [ $rc -eq 2 ] && grep -q 'unknown kind parts' "$err"; then
      rm -f "$err"
      none "$DIR has no parts command (update the Satelles checkout)"
    fi
    cat "$err" >&2
    rm -f "$err"
    exit $rc
    ;;
  check)
    exec "$NODE" "$HERE/satelles-check.mjs" "$DIR/src/extractor/cli/satelles.ts" "$@"
    ;;
  map)
    [ $# -eq 1 ] || { echo "usage: satelles.sh map <repo>" >&2; exit 2; }
    exec "$NODE" "$HERE/satelles-map.mjs" "${SATELLES_HOME:-$DIR}" "$1"
    ;;
  early | link)
    exec "$NODE" "$HERE/satelles-run.mjs" "$cmd" "$DIR/src/extractor/cli/satelles.ts" "$@"
    ;;
  plan-sentences)
    [ $# -eq 1 ] || { echo "usage: satelles.sh plan-sentences <state dir>" >&2; exit 2; }
    run=$(cd "$1" && pwd) || exit 2
    enc=$("$NODE" -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$run")
    curl -fsS -m 10 -X POST -H 'X-Satelles: 1' "$URL/api/plan-read?run=$enc" >/dev/null \
      || { echo "satelles: server at $URL did not take the plan" >&2; exit 1; }
    echo "plan sentences requested at $URL"
    ;;
  review)
    [ $# -ge 2 ] || { echo "usage: satelles.sh review <review.json> <artefact options…>" >&2; exit 2; }
    in=$1
    shift
    out="$(dirname "$in")/review.record.json"
    repo=.
    head=HEAD
    size=
    args=()
    while [ $# -gt 0 ]; do
      case $1 in
        --maat | --size) [ $# -ge 2 ] || { echo "satelles: $1 needs a value" >&2; exit 2; }; size=$2; shift 2; continue ;;
        --maat=* | --size=*) size=${1#*=}; shift; continue ;;
        --repo) repo=${2:-} ;; --head) head=${2:-} ;;
        --repo=*) repo=${1#--repo=} ;; --head=*) head=${1#--head=} ;;
      esac
      args+=("$1")
      shift
    done
    # A feedback round's XS is S to Satelles; so is S-presentational of a run from before that class was dropped.
    case $size in
      '') ;;
      [Mm]) size=M ;;
      [Ll]) size=L ;;
      [Ss] | [Ss]-* | [Xx][Ss]*) size=S ;;
      *) echo "satelles: unknown size $size: S, M or L" >&2; exit 2 ;;
    esac
    sha=$(git -C "$repo" rev-parse --verify "$head^{commit}" 2>/dev/null) || { echo "satelles: $head is no commit in $repo" >&2; exit 1; }
    "$NODE" "$HERE/review-artefact.mjs" record "$in" "$out" "$sha" >&2 || exit 1
    record=("$NODE" "$DIR/src/extractor/cli/satelles.ts" artefact review ${args[@]+"${args[@]}"} --vastleggen "$out")
    [ -n "$size" ] || exec "${record[@]}"
    err=$(mktemp)
    "${record[@]}" --maat "$size" 2>"$err"
    rc=$?
    # A Satelles from before the second opinion knows no --maat: record without it.
    if [ $rc -eq 2 ] && grep -q 'unknown option --maat' "$err"; then
      rm -f "$err"
      exec "${record[@]}"
    fi
    cat "$err" >&2
    rm -f "$err"
    exit $rc
    ;;
  review-md)
    [ $# -eq 1 ] || { echo "usage: satelles.sh review-md <review.json>" >&2; exit 2; }
    exec "$NODE" "$HERE/review-artefact.mjs" md "$1"
    ;;
  feedback)
    [ $# -ge 1 ] || { echo "usage: satelles.sh feedback <PR/MR url> [review.json] [--sinds <date>]" >&2; exit 2; }
    url=$1
    shift
    rest=()
    while [ $# -gt 0 ]; do
      case $1 in
        --sinds) [ $# -ge 2 ] || { echo "satelles: --sinds needs a date" >&2; exit 2; }; rest+=(--since "$2"); shift 2 ;;
        --sinds=*) rest+=(--since "${1#--sinds=}"); shift ;;
        *) rest=("$1" ${rest[@]+"${rest[@]}"}); shift ;;
      esac
    done
    change_of "$url"
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    curl -fsS -m 10 "$URL/api/judgments?project=$PROJECT" -o "$tmp/judgments.json" \
      && curl -fsS -m 10 "$URL/api/comments?project=$PROJECT&number=$NUMBER" -o "$tmp/comments.json" \
      || { echo "satelles: server at $URL gave no judgments for $PROJECT #$NUMBER" >&2; exit 1; }
    "$NODE" "$HERE/review-artefact.mjs" feedback "$tmp/judgments.json" "$tmp/comments.json" "$NUMBER" ${rest[@]+"${rest[@]}"}
    ;;
  change)
    [ $# -eq 1 ] || { echo "usage: satelles.sh change <PR/MR url>" >&2; exit 2; }
    change_of "$1"
    cd "$DIR" && exec "$NODE" src/extractor/cli/change.ts "$PROJECT" "$NUMBER" --model
    ;;
  *)
    echo "usage: satelles.sh dir | artefact <kind> … | parts --repo <repo> --base <ref> --head <ref> | check <intent|plan|review> <file> … | early <intent|plan|review> <file> … | link <intent|review> <file> … | review <review.json> … | review-md <review.json> | feedback <PR/MR url> [review.json] [--sinds <date>] | map <repo> | plan-sentences <state dir> | change <PR/MR url>" >&2
    exit 2
    ;;
esac
