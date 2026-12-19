#!/usr/bin/env bash
# Thin wrapper around Satelles' `satelles artefact` CLI for the implement pipeline (PIPELINE.md → Satelles).
# Exit 3 means: no usable Satelles on this machine; the caller carries on without it.
#
#   satelles.sh dir                              print the Satelles checkout
#   satelles.sh artefact <kind> <options…>       run `satelles artefact … --vastleggen <file>` (docs/artefacts.md of Satelles)
#   satelles.sh plan-sentences <state dir>       ask the running server to derive the plan's block sentences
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

cmd=${1:-}
[ $# -gt 0 ] && shift
case "$cmd" in
  dir)
    echo "$DIR"
    ;;
  artefact)
    # Without a file to record, Satelles would derive the artefact with its own Claude jobs.
    case " $* " in
      *" --vastleggen "* | *" --vastleggen="* | *" --record "* | *" --record="*) ;;
      *) echo "satelles: artefact needs --vastleggen <file>; the pipeline only records" >&2; exit 2 ;;
    esac
    exec "$NODE" "$DIR/src/extractor/cli/satelles.ts" artefact "$@"
    ;;
  plan-sentences)
    [ $# -eq 1 ] || { echo "usage: satelles.sh plan-sentences <state dir>" >&2; exit 2; }
    run=$(cd "$1" && pwd) || exit 2
    enc=$("$NODE" -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$run")
    curl -fsS -m 10 -X POST -H 'X-Satelles: 1' "$URL/api/plan-read?run=$enc" >/dev/null \
      || { echo "satelles: server at $URL did not take the plan" >&2; exit 1; }
    echo "plan sentences requested at $URL"
    ;;
  change)
    [ $# -eq 1 ] || { echo "usage: satelles.sh change <PR/MR url>" >&2; exit 2; }
    enc=$("$NODE" -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1")
    to=$(curl -sS -m 10 -o /dev/null -w '%{redirect_url}' "$URL/open?url=$enc") \
      || { echo "satelles: no server at $URL" >&2; exit 1; }
    hash=${to#*#}
    project=${hash%%@*}
    rest=${hash#*@}
    number=${rest%%[!0-9]*}
    if [ "$hash" = "$to" ] || [ -z "$project" ] || [ -z "$number" ]; then
      echo "satelles: no single project at $URL for $1" >&2
      exit 1
    fi
    cd "$DIR" && exec "$NODE" src/extractor/cli/change.ts "$project" "$number" --model
    ;;
  *)
    echo "usage: satelles.sh dir | artefact <kind> … | plan-sentences <state dir> | change <PR/MR url>" >&2
    exit 2
    ;;
esac
