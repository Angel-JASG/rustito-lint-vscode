<p align="center">
  <img src="editors/vscode/media/icon.png" alt="rustito-lint" width="120">
</p>

# rustito-lint

Linter para [rustito](https://git.alpyr.net/Angel-JASG/rustito), el transpilador a Rust.
Entra un `.rito` y sale una lista de hallazgos con linea, columna y longitud, en JSON
versionado. El linter esta escrito en rustito y compilado con rustito; la extension de
VS Code solo lo ejecuta y pinta.

## Estado

Tres reglas, contrato `contract_version: 1` y extension con diagnosticos al abrir y
guardar.

| Regla | Que detecta |
| --- | --- |
| `throw-text` | `throw "texto"` en vez de un error declarado |
| `naming` | nombres fuera de snake_case, UPPER_SNAKE_CASE o PascalCase |
| `unreachable` | sentencias despues de `return` o `throw` |

Faltan `unused-let`, `shadowing` y `global-mutable`: necesitan tabla de simbolos y
rustito todavia no tiene listas. No se anuncian hasta que existan.

## Instalar

La extension, que lleva el binario dentro:

```
./scripts/package.sh
code --install-extension editors/vscode/rustito-lint-0.1.0.vsix
```

El linter desde el fuente:

```
rustito build rito/ritolint.rito --out-dir build/ritolint
# binario: build/ritolint/program
```

Requiere rustito con las primitivas de E/S (`98c08f5` o posterior) en `PATH`, o la
variable `RUSTITO`.

## Uso

```
./build/ritolint/program tests/fixtures/05_throw_text.rito --json
```

El binario lo imprime en una sola linea:

```json
{"contract_version":1,"ok":true,"file":"tests/fixtures/05_throw_text.rito","parse_error":null,"findings":[{"rule":"throw-text","severity":"warning","message":"throw with a text literal","line":2,"col":11,"length":6,"hint":"declare an error and throw its variant"}]}
```

Opciones: `--json` (obligatorio), `--strict`, `--rules a,b`, `-` para leer stdin.
Codigos de salida: `0` limpio, `1` hallazgos o error de sintaxis, `2` uso o entrada
invalida. El contrato completo y los limites estan en [docs/design.md](docs/design.md).

## Como esta hecho

- `rito/ritolint.rito`: el linter. Scanner de una pasada, sin listas ni bucles, con el
  estado en globales. rustito lo compila a Rust y de ahi a un binario.
- `editors/vscode/`: el cliente TypeScript. Lanza el binario, le pasa el buffer por
  stdin y convierte el JSON en diagnosticos. No decide reglas.
- `tests/fixtures/`: nueve casos con su JSON esperado. Son el contrato ejecutable.

## Verificacion

```
./scripts/check.sh
```

Cinco pasos: `rustito check`, compilar, comparar los nueve fixtures, exigir que el linter
no se queje de si mismo y compilar la extension. Necesita `rustito` en `PATH`, en
`RUSTITO` o en `../rustito/target/debug/rustito`.

## Espejo

El canon vive en Kitzuna:

```
https://git.alpyr.net/Angel-JASG/rustito-lint-vscode
```

GitHub es un **espejo de solo lectura**. Las incidencias y los pull requests se gestionan
en Kitzuna, no en GitHub. El procedimiento para mantener el espejo esta en
[docs/mirror.md](docs/mirror.md).

## Estructura

```
rito/ritolint.rito   el linter, en rustito
tests/fixtures/      nueve casos y su JSON esperado
docs/                diseno y espejo
editors/vscode/      extension: cliente, gramatica, icono y binario
scripts/check.sh     puerta local
scripts/package.sh   genera el .vsix con el binario dentro
```

## Licencia

MIT. Consulta `LICENSE`.
