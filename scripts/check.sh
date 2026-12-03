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
set +e
strict_output="$("$BIN" tests/fixtures/08_combined.rito --json --strict)"
strict_code=$?
set -e
if [ "$strict_code" -ne 1 ]; then
    fail "--strict debe salir con 1, salio con $strict_code"
fi
case "$strict_output" in
    *'"severity":"error"'*) ;;
    *) fail "--strict no convierte los hallazgos en errores" ;;
esac
case "$strict_output" in
    *'"ok":false'*) ;;
    *) fail "--strict debe dejar ok en false" ;;
esac

filtered="$("$BIN" tests/fixtures/08_combined.rito --json --rules naming || true)"
case "$filtered" in
    *'"rule":"naming"'*) ;;
    *) fail "--rules naming no devuelve la regla naming" ;;
esac
case "$filtered" in
    *'"rule":"throw-text"'*) fail "--rules naming devuelve throw-text" ;;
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
case "$stdin_output" in
    *'"rule":"naming"'*) ;;
    *) fail "stdin no devuelve el hallazgo de naming" ;;
esac

negative="$(mktemp)"
printf 'error E {\n    Bad(Text)\n}\n\nfn main() {\n    // fn Bad() { throw "x" }\n    let text = "return throw fn Bad"\n    throw E.Bad("x")\n}\n' >"$negative"
negative_output="$("$BIN" "$negative" --json)"
rm -f "$negative"
case "$negative_output" in
    *'"findings":[]'*) ;;
    *) fail "una variante o un texto entre comillas no deben disparar reglas" ;;
esac

block_end="$(mktemp)"
printf 'fn f() {\n    return\n}\n\nfn main() {\n    print("x")\n}\n' >"$block_end"
block_output="$("$BIN" "$block_end" --json --rules unreachable)"
rm -f "$block_end"
case "$block_output" in
    *'"findings":[]'*) ;;
    *) fail "un return antes de la llave no debe marcar la llave" ;;
esac

crlf="$(mktemp)"
printf 'fn f() {\r\n    return\r\n\r\n    print("x")\r\n}\r\n' >"$crlf"
crlf_output="$("$BIN" "$crlf" --json --rules unreachable || true)"
rm -f "$crlf"
case "$crlf_output" in
    *'"line":4,"col":5,"length":10'*) ;;
    *) fail "CRLF no produce el hallazgo esperado" ;;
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
