#!/usr/bin/env bash
# Gives Gemini (agy) one job on a fresh copy of the last commit, so its own folder never has to be up to date.
# Usage: gemini_job.sh <name> <model> <read|edit> <prompt file>      models: agy models
# Result: testserver/gemini/<name>/report.md and changes.patch (apply with: git apply --index changes.patch). Git ignores the folder.
# Gemini cannot run commands this way, the first attempt ends the job: whoever starts it builds and tests.
set -euo pipefail
cd "$(dirname "$0")/../.."
name=$1 model=$2 mode=$3 prompt=$(cat "$4"); out=$PWD/testserver/gemini/$name
if [[ -e $out ]]; then echo "$out exists, pick another name"; exit 1; fi
mkdir -p "$out/work"; git archive HEAD | tar x -C "$out/work"; cp -r "$out/work" "$out/before"
git diff 8442801 HEAD -- kubejs dev/realcities/src dev/servertest dev/sim > "$out/work/TODAY.diff"; cp "$out/work/TODAY.diff" "$out/before/"
rules="You work in this folder only. This session cannot run ANY terminal command: one attempt ends it with nothing saved. Use only file and web tools, and start no subagent that needs commands. Claude builds and tests your work."
[[ $mode == edit ]] && flag=accept-edits || { flag=plan; rules="$rules Do not edit any file."; }
cd "$out/work"
timeout 3000 agy --print "$rules

$prompt" --model "$model" --mode "$flag" > "$out/report.md" 2> "$out/errors.log" < /dev/null || echo "agy exit $?"
cd "$out"; diff -ruN --no-dereference before work | sed -E 's#^(---|\+\+\+) (before|work)/#\1 \2/#' > changes.patch || true
echo "report: $(wc -l < report.md) lines, patch: $(wc -l < changes.patch) lines"; if [[ ! -s report.md ]]; then tail -3 errors.log; exit 1; fi
