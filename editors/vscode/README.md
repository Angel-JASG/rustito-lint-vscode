# Extension de VS Code

Linter de rustito. El cliente solo lanza el binario `ritolint` y pinta los diagnosticos.
No incluye gramatica: el resaltado vive en la extension de rustito.

## Requisitos

- VS Code 1.80 o superior.
- El binario `ritolint` en `PATH`, o la ruta configurada en `rustito.lint.path`.
- Node.js y npm para compilar el cliente.

## Compilar y probar en local

```
cd editors/vscode
npm ci
npm run compile
```

Abre la carpeta `editors/vscode` en VS Code y pulsa F5. Se abre una ventana de extensiones
de desarrollo. Abre cualquier archivo `.rito`.

## Configuracion

| Ajuste | Por defecto | Descripcion |
| --- | --- | --- |
| `rustito.lint.path` | `ritolint` | Ruta al binario que implementa el linter |
| `rustito.lint.strict` | `false` | Convierte los hallazgos en errores |

## Funciones

- Diagnostico al abrir y al guardar. Se lintea el contenido del buffer pasando el texto
  por stdin, asi que los cambios sin guardar tambien cuentan.
- En un workspace no confiable no se ejecuta el linter; `rustito.lint.path` tiene
  `scope: machine` para que un workspace no pueda elegir el binario.
- Comando `rustito: lint file`.
- Mapea cada hallazgo a un `Diagnostic` con `source: "ritolint"` y `code: rule`.
- Si el binario no existe, muestra un mensaje con la ruta configurada.

## Prueba de aceptacion

1. Abre un archivo `.rito` con un `let` mal nombrado.
2. Guarda.
3. El subrayado debe aparecer en la linea y columna exactas, con entrada en Problems.

La captura de esta prueba se anade cuando exista la grabacion. No se publica una imagen
que no corresponda al comportamiento real.
