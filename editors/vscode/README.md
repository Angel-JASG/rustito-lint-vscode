# Extension de VS Code

Linter de rustito. El cliente lanza el binario `ritolint` y pinta los diagnosticos. Incluye
la gramatica TextMate y el icono del lenguaje, asi que el resaltado y el icono de los
archivos `.rito` funcionan aunque no este instalada la extension de rustito.

## Requisitos

- VS Code 1.80 o superior.
- El binario `ritolint`. La extension trae uno en `bin/ritolint`; si no existe, busca
  `ritolint` en `PATH`; y si configuras `rustito.lint.path`, manda esa ruta.

## Instalar

```
cd editors/vscode
npm ci
npm run compile
npx @vscode/vsce package
code --install-extension rustito-lint-0.1.0.vsix
```

O desde la raiz del repo, que ademas compila el linter y copia el binario dentro del
paquete:

```
./scripts/package.sh
```

## Probar en desarrollo

```
cd editors/vscode
npm ci
npm run compile
code .
```

Con esa carpeta abierta, F5 abre una ventana `[Extension Development Host]`. Abre un
`.rito` ahi, no en la ventana original.

## Configuracion

| Ajuste | Por defecto | Descripcion |
| --- | --- | --- |
| `rustito.lint.path` | vacio | Ruta al binario. Vacio usa el incluido y, si no, el de `PATH` |
| `rustito.lint.strict` | `false` | Convierte los hallazgos en errores |

## Funciones

- Diagnostico al abrir y al guardar. Se lintea el contenido del buffer pasando el texto
  por stdin, asi que los cambios sin guardar tambien cuentan.
- Resaltado TextMate y configuracion del lenguaje (comentarios `//`, pares de llaves).
- Icono de rustito para los archivos `.rito` cuando el tema de iconos activo no tiene uno.
- En un workspace no confiable no se ejecuta el linter; `rustito.lint.path` tiene
  `scope: machine` para que un workspace no pueda elegir el binario.
- Comando `rustito: lint file`.
- Mapea cada hallazgo a un `Diagnostic` con `source: "ritolint"` y `code: rule`.
- Si el binario no existe, muestra un mensaje con la ruta que intento.

## Sobre la gramatica

`source.rustito` es una copia de la gramatica del repo de rustito. Se duplica a proposito
para que esta extension sea autosuficiente. Si las dos extensiones estan instaladas, VS
Code registra dos gramaticas para el mismo scope; el resaltado sigue funcionando, pero
conviene no mantener dos copias divergentes.

## Prueba de aceptacion

1. Abre un archivo `.rito` con un `let` mal nombrado.
2. Guarda.
3. El subrayado debe aparecer en la linea y columna exactas, con entrada en Problems.

La captura de esta prueba se anade cuando exista la grabacion. No se publica una imagen
que no corresponda al comportamiento real.

## Canon

El canon vive en https://git.alpyr.net/Angel-JASG/rustito-lint-vscode. GitHub es un espejo
de solo lectura. El procedimiento esta en `../docs/mirror.md`.
