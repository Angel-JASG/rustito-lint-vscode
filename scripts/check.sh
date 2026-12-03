#!/usr/bin/env bash
# Puerta local de rustito-lint-vscode. Sin red salvo npm ci para la extension.
set -euo pipefail

cd "$(dirname "$0")/.."

step() {
    echo "==> $*"
}

fail() {
    echo "FALLO: $*" >&2
    exit 1
}

find_rustito() {
    if [ -n "${RUSTITO:-}" ]; then
        printf '%s' "$RUSTITO"
        return
    fi
    if [ -x ../rustito/target/debug/rustito ]; then
        printf '%s' ../rustito/target/debug/rustito
        return
    fi
    if command -v rustito >/dev/null 2>&1; then
        command -v rustito
        return
    fi
    fail "no encuentro rustito; define RUSTITO o compila ../rustito"
}

RUSTITO="$(find_rustito)"

step "1/4 rustito check de ritolint.rito"
"$RUSTITO" check rito/ritolint.rito

step "2/4 compilar ritolint.rito"
"$RUSTITO" build rito/ritolint.rito --out-dir build/ritolint
BIN=build/ritolint/program

step "3/4 fixtures contra el JSON esperado"
for fixture in tests/fixtures/*.rito; do
    expected="${fixture%.rito}.json"
    actual="$(mktemp)"
    set +e
    "$BIN" "$fixture" --json --rules throw-text,naming,unreachable >"$actual"
    code=$?
    set -e
    case "$fixture" in
        tests/fixtures/01_clean.rito)
            if [ "$code" -ne 0 ]; then
                cat "$actual" >&2
                fail "$fixture deberia salir con 0"
            fi
            ;;
        *)
            if [ "$code" -ne 1 ]; then
                cat "$actual" >&2
                fail "$fixture deberia salir con 1"
            fi
            ;;
    esac
    if ! diff -u "$expected" "$actual"; then
        fail "$fixture no coincide con su JSON esperado"
    fi
    rm -f "$actual"
done

step "3b/4 --strict y errores de uso"
strict_output="$("$BIN" tests/fixtures/08_combined.rito --json --strict || true)"
case "$strict_output" in
    *'"severity":"error"'*) ;;
    *) fail "--strict no convierte los hallazgos en errores" ;;
esac

set +e
"$BIN" >/dev/null 2>&1
usage_code=$?
"$BIN" tests/fixtures/01_clean.rito --json --rules desconocida >/dev/null 2>&1
rule_code=$?
set -e
if [ "$usage_code" -ne 2 ]; then
    fail "sin argumentos debe salir con 2, salio con $usage_code"
fi
if [ "$rule_code" -ne 2 ]; then
    fail "--rules desconocida debe salir con 2, salio con $rule_code"
fi

broken="$(mktemp)"
printf 'fn main() {\n    print("x)\n}\n' >"$broken"
set +e
broken_output="$("$BIN" "$broken" --json)"
broken_code=$?
set -e
rm -f "$broken"
if [ "$broken_code" -ne 1 ]; then
    fail "un string sin cerrar debe salir con 1, salio con $broken_code"
fi
case "$broken_output" in
    *'"parse_error":null'*) fail "un string sin cerrar debe producir parse_error" ;;
    *'"parse_error":{'*) ;;
    *) fail "un string sin cerrar no devolvio JSON de error" ;;
esac

stdin_output="$(printf 'fn Bad() {\n    return\n}\n' | "$BIN" - --json --rules naming || true)"
case "$stdin_output" in
    *'"file":"<stdin>"'*) ;;
    *) fail "stdin no informa file <stdin>" ;;
esac

step "4/4 extension de VS Code"
if [ -f editors/vscode/package.json ]; then
    (
        cd editors/vscode
        npm ci
        npm run compile
    )
else
    echo "ok: sin extension todavia"
fi

echo "ok: ritolint y su extension pasan la puerta"
