#!/usr/bin/env bash
# T033 — Classify a Turtle file with HermiT (via ROBOT) and write results in the comparison shape
# (contracts/hermit-check.md). Runs in GitHub Actions; needs Java 17+ and Node 22+.
#
# Usage:
#   hermit.sh <data.ttl> <out.json>                       study/model/query results
#   hermit.sh --all-entailments <data.ttl> <out.json>     every named subclass and type assertion
#   hermit.sh --all-entailments --with-results <data.ttl> <out.json>   both (release fixtures)
#
# ROBOT is downloaded once (pinned version, SHA-256 checked) unless ROBOT_JAR points to a jar.
# Exits non-zero if HermiT finds the ontology inconsistent or a class unsatisfiable.
set -euo pipefail

ROBOT_VERSION="${ROBOT_VERSION:-v1.9.11}"
ROBOT_SHA256="${ROBOT_SHA256:-53cd275c8e4c0dad1fc2c1c34174876795cd7d6b6926e1444adcbb0cb3c7ab26}"
ROBOT_JAR="${ROBOT_JAR:-$HOME/.robot/robot-${ROBOT_VERSION}.jar}"

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
all=0; with_results=0
while [[ "${1:-}" == --* ]]; do
  case "$1" in
    --all-entailments) all=1 ;;
    --with-results) with_results=1 ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
  shift
done
data="${1:?usage: hermit.sh [--all-entailments [--with-results]] <data.ttl> <out.json>}"
out="${2:?usage: hermit.sh [--all-entailments [--with-results]] <data.ttl> <out.json>}"

sha256_of() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

if [[ ! -f "$ROBOT_JAR" ]]; then
  mkdir -p "$(dirname "$ROBOT_JAR")"
  echo "Downloading ROBOT ${ROBOT_VERSION}…" >&2
  curl -fsSL -o "$ROBOT_JAR.part" "https://github.com/ontodev/robot/releases/download/${ROBOT_VERSION}/robot.jar"
  mv "$ROBOT_JAR.part" "$ROBOT_JAR"
fi
actual="$(sha256_of "$ROBOT_JAR")"
if [[ "$actual" != "$ROBOT_SHA256" ]]; then
  echo "ROBOT jar checksum mismatch: expected $ROBOT_SHA256, got $actual" >&2
  rm -f "$ROBOT_JAR"; exit 1
fi
robot() { java -Xmx6g -jar "$ROBOT_JAR" "$@"; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

reason() { # input… output
  local output="${*: -1}"; local inputs=("${@:1:$#-1}")
  local args=()
  for i in "${inputs[@]}"; do args+=(--input "$i"); done
  if (( ${#inputs[@]} > 1 )); then
    robot merge "${args[@]}" reason --reasoner hermit \
      --axiom-generators "SubClass EquivalentClass ClassAssertion" --include-indirect true \
      --remove-redundant-subclass-axioms false --exclude-tautologies structural --output "$output"
  else
    robot reason "${args[@]}" --reasoner hermit \
      --axiom-generators "SubClass EquivalentClass ClassAssertion" --include-indirect true \
      --remove-redundant-subclass-axioms false --exclude-tautologies structural --output "$output"
  fi
}
query() { robot query --input "$1" --query "$here/queries/$2" "$3"; }
subclasses_of() { # reasoned root output
  sed "s|ROOT|$2|" "$here/queries/subclasses-of.rq.template" > "$work/sub.rq"
  robot query --input "$1" --query "$work/sub.rq" "$3"
}

common=(--data "$data" --sha256 "$(sha256_of "$data")")

# Pass 1: the data alone.
reason "$data" "$work/pass1.ttl"

if (( all )); then
  query "$work/pass1.ttl" subclasses.rq "$work/sub1.tsv"
  query "$work/pass1.ttl" equivalents.rq "$work/eq1.tsv"
  query "$work/pass1.ttl" types.rq "$work/types1.tsv"
  node "$here/hermit-results.mjs" --all-entailments "${common[@]}" \
    --subclasses "$work/sub1.tsv" --equivalents "$work/eq1.tsv" --types "$work/types1.tsv" --out "$work/entailments.json"
  if (( ! with_results )); then cp "$work/entailments.json" "$out"; exit 0; fi
fi

# Pass 2: the data plus query classes built from HermiT's own function and mechanism classes.
nsf="$(node -e "import('$here/../../js/config.js').then(m=>console.log(m.CONFIG.iri.nervousSystemFunction))")"
mech="$(node -e "import('$here/../../js/config.js').then(m=>console.log(m.CONFIG.iri.biomechFeature))")"
subclasses_of "$work/pass1.ttl" "$nsf" "$work/functions.tsv"
subclasses_of "$work/pass1.ttl" "$mech" "$work/mechanisms.tsv"
node "$here/query-ontology.mjs" --functions "$work/functions.tsv" --mechanisms "$work/mechanisms.tsv" \
  --out "$work/queries.ttl" --map "$work/queries-map.json"
reason "$data" "$work/queries.ttl" "$work/pass2.ttl"
query "$work/pass2.ttl" subclasses.rq "$work/sub2.tsv"
query "$work/pass2.ttl" equivalents.rq "$work/eq2.tsv"
query "$work/pass2.ttl" types.rq "$work/types2.tsv"
node "$here/hermit-results.mjs" "${common[@]}" --map "$work/queries-map.json" \
  --subclasses "$work/sub2.tsv" --equivalents "$work/eq2.tsv" --types "$work/types2.tsv" --out "$work/results.json"

if (( all )); then
  node -e "const fs=require('fs');const e=JSON.parse(fs.readFileSync(process.argv[1]));e.results=JSON.parse(fs.readFileSync(process.argv[2]));fs.writeFileSync(process.argv[3],JSON.stringify(e,null,1)+'\n')" \
    "$work/entailments.json" "$work/results.json" "$out"
else
  cp "$work/results.json" "$out"
fi
