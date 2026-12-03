#!/usr/bin/env bash
# Empaqueta la extension con el binario dentro, para instalar sin depender del PATH.
set -euo pipefail

cd "$(dirname "$0")/.."

./scripts/check.sh

mkdir -p editors/vscode/bin
cp build/ritolint/program editors/vscode/bin/ritolint
chmod +x editors/vscode/bin/ritolint

cd editors/vscode
npx --yes @vscode/vsce package

echo "ok: editors/vscode/rustito-lint-0.1.0.vsix"
echo "instalar: code --install-extension editors/vscode/rustito-lint-0.1.0.vsix"
