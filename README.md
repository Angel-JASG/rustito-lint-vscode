<p align="center">
  <img src="editors/vscode/media/icon.png" alt="rustito lint" width="120">
</p>

# rustito-lint-vscode

Linter de rustito escrito en `.rito` y compilado con rustito. Expone un binario CLI con
salida JSON versionada y una extension de VS Code que solo lanza ese binario.

## Estado

- `rito/ritolint.rito`: implementado. Reglas `throw-text`, `naming` y `unreachable`.
- `tests/fixtures/`: ocho casos con su JSON esperado. Son el contrato, porque el oraculo
  Rust que describia el plan original no esta en este remoto.
- `editors/vscode/`: extension con diagnosticos al abrir y guardar.
- `scripts/check.sh`: compila el linter, compara los fixtures y compila la extension.

El plan completo, con el contrato y las decisiones pendientes de un oraculo futuro, esta en
[docs/ritolint-plan.md](docs/ritolint-plan.md).

## Uso

```
rustito build rito/ritolint.rito --out-dir build/ritolint
./build/ritolint/program tests/fixtures/05_throw_text.rito --json
```

```
{"contract_version":1,"ok":true,"file":"tests/fixtures/05_throw_text.rito","parse_error":null,
 "findings":[{"rule":"throw-text","severity":"warning","message":"throw with a text literal",
              "line":2,"col":11,"length":6,"hint":"declare an error and throw its variant"}]}
```

`rustito run` no pasa argumentos al programa: compila con `rustito build` y ejecuta el
binario. La ruta del CLI debe ser ASCII imprimible; la extension lintea por stdin. `-`
lee de stdin. `--strict` convierte los hallazgos en errores. `--rules
throw-text,naming,unreachable` filtra las reglas.

## Verificacion

```
./scripts/check.sh
```

Requiere `rustito` en `PATH`, la variable `RUSTITO` o el binario en
`../rustito/target/debug/rustito`. El paso de la extension ejecuta `npm ci` y
`npm run compile` si existe `editors/vscode/package.json`.

## Licencia

MIT. Consulta `LICENSE`.
