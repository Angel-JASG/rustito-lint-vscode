# Plan de ritolint en rustito

Estado del repo: `main` partia de `README.md` y `LICENSE` (`77d01ad`). No existe
`crates/ritolint`, ni el oraculo Rust que describia el plan original. Este documento
sustituye ese plan y queda como contrato de la implementacion actual en
`rito/ritolint.rito`.

## Objetivo

Escribir el linter en `rito/ritolint.rito`, compilarlo con rustito y exponerlo como un
binario CLI con salida JSON. La extension de VS Code solo lanza ese binario y pinta los
diagnosticos. No se recrea el oraculo Rust: los fixtures y su JSON esperado son el
contrato.

## Base disponible

rustito `98c08f5` anade nueve primitivas totales. No hay listas, structs, bucles ni E/S
generica. Si el linter necesita algo que no este aqui, para y revisa el alcance.

| Primitiva | Firma | Semantica |
| --- | --- | --- |
| `read_text` | `read_text(ruta: Text) -> Text` | UTF-8 o `""` si falla |
| `read_stdin` | `read_stdin() -> Text` | todo stdin o `""` |
| `read_args` | `read_args() -> Text` | argumentos desde el 1 unidos por `"\n"` |
| `file_exists` | `file_exists(ruta: Text) -> Bool` | `true` si es un archivo regular |
| `exit` | `exit(codigo: Int)` | termina el proceso, solo como sentencia |
| `texto.len()` | `Int` | caracteres Unicode |
| `texto.at(i)` | `Text` | un caracter; `""` fuera de rango |
| `texto.slice(a, b)` | `Text` | `[a, b)` recortado; vacio si `a >= b` |
| `texto.index_of(aguja)` | `Int` | primera aparicion o `-1`; `-1` si la aguja es vacia |

Los nueve nombres estan reservados en rustito. `rustito run` no pasa argumentos al
programa; hay que compilar con:

```
rustito build rito/ritolint.rito --out-dir build/ritolint
./build/ritolint/program <ruta> --json [--rules ...] [--strict]
```

`read_args()` entrega `ruta\n--json\n...`; los argumentos no pueden contener saltos de
linea. La ruta del CLI debe ser ASCII imprimible para poder escaparla en el JSON; la
extension no pasa rutas porque lintea el buffer por stdin.

## CLI

```
ritolint <ruta|-> --json [--rules id,id,...] [--strict]
```

- `-` lee de `read_stdin()`; cualquier otra ruta usa `read_text`.
- Sin `--json`: `exit(2)`. No hay modo humano.
- `--rules` vacio, ausente o sin valor: las tres reglas. Si aparece un id desconocido o
  no implementado: JSON con `ok: false` y `exit(2)`.
- `--strict`: convierte todos los hallazgos a `severity: "error"`.
- Si `!file_exists(ruta)`: JSON con `ok: false` y `exit(2)`. Si `read_text` falla,
  devuelve `""` y no se distingue de un archivo vacio; queda documentado como limitacion
  de las primitivas actuales.
- Limites de entrada: 65536 caracteres, 2000 lineas y 2048 caracteres por linea. El
  limite de linea se comprueba dentro de `find_newline`, antes de agotar la pila. Si se
  supera alguno, se imprime un JSON con `ok: false` y `parse_error`, y se sale con 2.
- Se acepta CRLF: `\r` se trata como blanco al final de linea y no genera `unreachable`.
- `--` termina los flags; lo que venga despues es la ruta.
- La ruta y `--rules` se validan contra caracteres seguros. Una ruta con caracteres de
  control o no ASCII, o una regla con caracteres fuera de `[a-z_,-]`, se rechaza con
  `exit(2)` antes de construir el JSON.
- Los errores de uso o de archivo inexistente no van a stderr: rustito no tiene una
  primitiva de stderr. Se emite un JSON con `parse_error` y se sale con 2. Un fallo de
  lectura de un archivo existente se trata como archivo vacio y sale 0 (limitacion de
  `read_text`).

## Contrato JSON

```json
{"contract_version":1,"ok":true,"file":"a.rito","parse_error":null,
 "findings":[{"rule":"throw-text","severity":"warning","message":"...",
              "line":2,"col":11,"length":12,"hint":"..."}]}
```

- `ok` es `false` si hay `parse_error` o algun hallazgo `error`.
- `parse_error` y `findings` son excluyentes.
- `length` en caracteres. El editor usa `col - 1` y `col - 1 + length`.
- Orden estable: `line`, `col`, `rule`.
- `parse_error` es `null` o `{"line":1,"col":1,"message":"..."}`.
- `hint` puede faltar si la regla no lo define; el resto de campos es obligatorio.
- Codigos de salida: 0 limpio, 1 hallazgos o error de sintaxis, 2 uso o archivo
  inexistente. Un fallo de lectura tras `file_exists` se trata como archivo vacio.
- Solo JSON en stdout. Los errores de uso van en el JSON de `parse_error`.

## Reglas v0.2

Solo se implementan estas tres. Las demas del linter anterior no existen aqui.

### throw-text

- Dispara tras el token `throw`, saltando espacios, si el siguiente caracter es `"`.
- `line`: linea del `throw`.
- `col`: columna de la comilla de apertura, 1-based.
- `length`: caracteres del literal fuente, incluidas las dos comillas.
- `severity`: `warning`.
- `message`: `throw with a text literal`.
- `hint`: `declare an error and throw its variant`.

### naming

- Dispara con el identificador que sigue a `fn`, `let`, `macro` o `error`.
- `fn`, `let`, `macro`: snake_case (minusculas, digitos y `_`, sin guion bajo inicial ni
  final).
- Un `let` global (nivel 0 de llaves) admite snake_case o UPPER_SNAKE_CASE, porque los
  globales se escriben como constantes. Un `let` dentro de una funcion exige snake_case.
- `error`: PascalCase (empieza por mayuscula, sin `_`).
- `line`/`col`/`length`: del identificador.
- `severity`: `warning`.
- Mensajes:
  - `function name 'X' is not snake_case`
  - `variable name 'X' is not snake_case`
  - `global name 'X' is not snake_case or UPPER_SNAKE_CASE`
  - `macro name 'X' is not snake_case`
  - `error name 'X' is not PascalCase`
- `hint`: `rename to 'sugerencia'`. La conversion es determinista:
  - snake: separar mayusculas con `_`, minusculas, colapsar `_` repetidos y quitar los de
    los extremos.
  - Pascal: separar por `_`, capitalizar cada palabra y unir.

### unreachable

- Estado por nivel de llaves: la sentencia anterior en ese nivel fue `return` o `throw`.
- Cualquier sentencia nueva que empiece en ese nivel despues de una de esas es un
  hallazgo.
- `line`/`col`: primer caracter no blanco de la sentencia.
- `length`: hasta el ultimo caracter no blanco de la linea, sin el salto.
- `severity`: `warning`.
- Mensajes: `unreachable statement after return` o `unreachable statement after throw`.
- `hint`: `remove the statement or move it before the return`.

## Scanner

Sin listas ni bucles, el diseno es recursion con estado en parametros y globales:

- Globales `FINDINGS` (Text) y `FINDING_COUNT` (Int) para construir el JSON sin listas.
- Recorrer por lineas con `index_of("\n")` y `slice`; dentro de cada linea, avanzar token
  a token con recursion. Profundidad acotada por lineas mas tokens de la linea actual; por
  eso el limite de entrada.
- Estado por llamada: indice, linea, columna, profundidad de llaves, ultima palabra clave,
  y si la sentencia anterior del nivel fue `return`/`throw`.
- Tokens: `//` hasta fin de linea, `"..."` con escapes, identificadores, numeros, `{ } ( )`
  y operadores. Ignorar espacios y tabs.
- Errores de sintaxis del scanner: cadena sin cerrar, comentario sin cerrar, llaves o
  parentesis desbalanceados. Producir `parse_error` y salir 1.
- `json_escape` recursivo para `"`, `\`, salto y tab. Las rutas y reglas con
  caracteres de control se rechazan antes de llegar al JSON.
- Orden: emitir en orden de fuente. Si dos reglas caen en la misma posicion, el orden fijo
  es `throw-text`, `naming`, `unreachable`.

## Fixtures

`tests/fixtures/` contiene estos nueve casos y su `.json` esperado:

| Archivo | Cubre |
| --- | --- |
| `01_clean.rito` | Sin hallazgos, `ok: true`, salida 0 |
| `02_naming_fn.rito` | `fn GetUser` -> snake_case |
| `03_naming_let.rito` | `let UserName` -> snake_case |
| `04_naming_error.rito` | `error bad_name` -> PascalCase |
| `05_throw_text.rito` | `throw "boom"` -> throw-text |
| `06_unreachable_return.rito` | Sentencia tras `return` |
| `07_unreachable_throw.rito` | throw-text y sentencia tras `throw` |
| `08_combined.rito` | Las tres reglas y orden estable |
| `09_global_naming.rito` | Global en UPPER_SNAKE_CASE aceptado, local en mayusculas rechazado |

Cada `.json` se reviso a mano contra el fuente. `scripts/check.sh` hace:

1. `rustito check rito/ritolint.rito`
2. `rustito build rito/ritolint.rito --out-dir build/ritolint`
3. Recorrer los fixtures, ejecutar el binario con `--json --rules
   throw-text,naming,unreachable`, comparar con el `.json` exacto y fallar si no coincide.
   Las rutas son estables porque el script siempre corre desde la raiz.
4. `npm ci && npm run compile` en `editors/vscode` si existe `package.json`, mas
   comprobaciones de `--strict`, filtrado por `--rules`, reglas desconocidas,
   `parse_error`, stdin, CRLF y casos negativos de comentarios, strings y variantes.

Si algun dia aparece el oraculo Rust, anadir `scripts/diff-vs-ref.sh` y comparar ambos. No
se inventa ahora.

## Extension de VS Code

Crear `editors/vscode/`:

- `package.json`: `name: "rustito-lint"`, `displayName: "rustito lint"`,
  `publisher: "alpyr"`, `engines.vscode: ^1.80.0`, `main: ./out/extension.js`,
  `activationEvents: ["onLanguage:rustito"]`.
- Contribuir el lenguaje `rustito` para `.rito`, sin gramatica (la del repo rustito).
- Ajustes `rustito.lint.path` (default `"ritolint"`, `scope: "machine"` para que un
  workspace no elija el binario) y `rustito.lint.strict` (Bool). En un workspace no
  confiable la extension no ejecuta el linter.
- Al abrir y guardar: lanzar el binario con `- --json` y `--strict` si el ajuste esta
  activo, pasando `document.getText()` por stdin. Asi se lintea el buffer sin guardar.
- Comando `rustito: lint file`.
- Mapear `finding` a `Diagnostic`:
  `Range(line-1, col-1, line-1, col-1+length)`, `source: "ritolint"`, `code: rule`,
  `message: message` mas `hint` si existe.
- Si el binario no existe (`ENOENT`), mostrar un mensaje con la ruta configurada y como
  instalarlo. No fallar en silencio.
- Validar `contract_version` y `findings`; acotar lineas, columnas y longitudes al
  documento antes de crear el `Diagnostic`.
- `scripts`: `compile` (`tsc -p ./`), `watch`, `vscode:prepublish`.
- `.vscodeignore`: excluir `node_modules/**` y `client.ts`; nunca `out/**`.
- Icono: copiar `rustito.png` a `media/icon.png` y declarar `"icon": "./media/icon.png"`.
- Dependencias: solo `@types/vscode` y `typescript`. Commitear `package-lock.json`.

## Aceptacion

```
cd ~/Documents/GIT/rustito && ./scripts/check.sh
cd ~/Documents/GIT/rustito-lint-vscode && ./scripts/check.sh
cd editors/vscode && npm ci && npm run compile
```

Ademas, F5 sobre `editors/vscode`, abrir un `.rito` con un `let` mal nombrado y comprobar
el subrayado y la entrada en Problems. La captura se documenta cuando exista; no se
publican maquetas.

## Lo que no se hace

- No recrear el oraculo Rust ni `crates/ritolint`.
- No anadir listas, structs ni bucles a rustito.
- No duplicar la gramatica TextMate.
- No crear un LSP nuevo.
- No hacer `git push`.
