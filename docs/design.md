# Diseno de ritolint

`rito/ritolint.rito` es el linter completo: scanner, reglas y JSON. rustito lo compila a
Rust y de ahi a un binario. La extension de VS Code solo lo ejecuta.

Tres reglas (`throw-text`, `naming`, `unreachable`) y contrato JSON version 1. Lo que no
esta aqui, no existe: no hay arreglo automatico, ni modo carpeta, ni supresion por
comentarios.

## Por que en rustito

Porque el lenguaje alcanza. rustito tiene recursion, texto, enteros, globales mutables y
nueve primitivas de E/S, que es todo lo que un linter de una pasada necesita. No hay
listas ni structs, y por eso el estado vive en globales y viaja por parametros.

El precio, dicho claro: sin tabla de simbolos no se pueden implementar `unused-let` ni
`shadowing`. `global-mutable` tampoco. Esas tres necesitan listas en el lenguaje.

## Base del lenguaje

rustito `98c08f5` anade nueve primitivas totales: no lanzan y no participan en la
inferencia de errores.

| Primitiva | Firma | Semantica |
| --- | --- | --- |
| `read_text` | `read_text(ruta: Text) -> Text` | UTF-8 o `""` si falla |
| `read_stdin` | `read_stdin() -> Text` | todo stdin o `""` |
| `read_args` | `read_args() -> Text` | argumentos desde el 1 unidos por `"\n"` |
| `file_exists` | `file_exists(ruta: Text) -> Bool` | `true` si es un archivo regular |
| `exit` | `exit(codigo: Int)` | termina el proceso, solo como sentencia |
| `texto.len()` | `Int` | caracteres Unicode, no bytes |
| `texto.at(i)` | `Text` | un caracter; `""` fuera de rango |
| `texto.slice(a, b)` | `Text` | `[a, b)` recortado; vacio si `a >= b` |
| `texto.index_of(aguja)` | `Int` | primera aparicion o `-1` |

`read_args()` entrega `ruta\n--json\n...`; los argumentos no pueden contener saltos de
linea. `rustito run` no pasa argumentos al programa: hay que compilar con
`rustito build` y ejecutar el binario.

## CLI

```
ritolint <ruta|-> --json [--rules id,id,...] [--strict]
```

- `-` lee de stdin. Sin `--json` se sale con 2: no hay modo humano.
- `--rules` ausente o vacio aplica las tres reglas. Un id desconocido sale con 2.
- `--strict` convierte todos los hallazgos a `severity: "error"`.
- Si la ruta no existe, sale con 2. Si `read_text` falla despues de existir, se trata
  como archivo vacio: es una limitacion de la primitiva.
- Limites: 65536 caracteres, 2000 lineas, 2048 por linea y 128 argumentos. Se comprueban
  antes de agotar la pila.
- Se acepta CRLF. `--` termina las banderas.
- Ruta y reglas se validan contra caracteres seguros antes de construir el JSON.
- Los errores de uso no van a stderr (rustito no tiene stderr): se emite un JSON con
  `parse_error` y se sale con 2.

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
- `hint` puede faltar; el resto de campos es obligatorio.
- Codigos de salida: 0 limpio, 1 hallazgos o error de sintaxis, 2 uso o entrada invalida.
- Solo JSON en stdout.

## Reglas

### throw-text

- Dispara tras el token `throw` si el siguiente caracter es `"`.
- `line`: la del `throw`. `col`: la comilla de apertura. `length`: el literal fuente con
  sus dos comillas.
- `message`: `throw with a text literal`. `hint`: `declare an error and throw its variant`.

### naming

- Dispara con el identificador que sigue a `fn`, `let`, `macro` o `error`.
- `fn`, `let`, `macro`: snake_case. Un `let` global (nivel 0 de llaves) admite tambien
  UPPER_SNAKE_CASE, porque los globales se escriben como constantes.
- `error`: PascalCase.
- Mensajes: `function name 'X' is not snake_case`, `variable name ...`,
  `global name 'X' is not snake_case or UPPER_SNAKE_CASE`, `macro name ...`,
  `error name 'X' is not PascalCase`.
- `hint`: `rename to 'sugerencia'`, con la conversion determinista.

### unreachable

- `DEPTH_STATE` guarda un caracter por nivel de llaves: `0` normal, `r` ya se hizo
  `return`, `t` ya se hizo `throw`.
- Cualquier sentencia que empiece en ese nivel despues de una de esas es un hallazgo.
- `message`: `unreachable statement after return` o `... after throw`.

## Fixtures

`tests/fixtures/` contiene nueve casos con su `.json` esperado. Son el contrato
ejecutable: si cambia una regla, cambia el fixture a proposito.

| Archivo | Cubre |
| --- | --- |
| `01_clean.rito` | Sin hallazgos, `ok: true`, salida 0 |
| `02_naming_fn.rito` | `fn GetUser` |
| `03_naming_let.rito` | `let UserName` |
| `04_naming_error.rito` | `error bad_name` |
| `05_throw_text.rito` | `throw "boom"` |
| `06_unreachable_return.rito` | Sentencia tras `return` |
| `07_unreachable_throw.rito` | throw-text y sentencia tras `throw` |
| `08_combined.rito` | Las tres reglas y orden estable |
| `09_global_naming.rito` | Global UPPER_SNAKE aceptado, local en mayusculas no |

## Como anadir una regla

1. Escribe la funcion en `rito/ritolint.rito` y llamala desde `handle_word`,
   `handle_string` o `check_unreachable`, donde tengas el token.
2. Anade el id a `validate_rules` y a `RULES`.
3. Anade un fixture con su `.json` y actualiza `docs/design.md`.
4. `./scripts/check.sh`. El paso 4 exige que el linter siga sin quejarse de si mismo.

Si la regla necesita recordar nombres ya vistos, para: no se puede sin listas.

## Lo que no hay

- Sin listas, structs ni bucles en el lenguaje usado: todo es recursion.
- Sin modo carpeta: un archivo por invocacion.
- Sin arreglo automatico y sin supresion por comentarios.
- Sin LSP: la integracion es lanzar el binario.
