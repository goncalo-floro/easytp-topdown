#!/bin/sh
# A interface testa-se com a ferramenta Testes. Uso: sh tests/own.sh [all]
set -e
out=${OUT:-$(mktemp -d)/site}
node making/site.mjs "$out"
node "${TESTS:-../easytp-tests}/tests.mjs" new tests/own.json "$out" --no-github
mkdir -p "$out/samples"; cp tests/samples/mapa.jpg "$out/samples/"
node "$out/web-tests/run.mjs" "$@"
