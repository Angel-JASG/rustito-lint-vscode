# Changelog

Todas las fechas usan el formato AAAA-MM-DD.

## 0.1.0 - 2026-12-03

Primera version. Linter de rustito escrito en rustito y compilado con rustito.

### Anadido

- `rito/ritolint.rito`: scanner de una pasada, sin listas ni bucles, con el estado en
  globales.
- Reglas `throw-text`, `naming` y `unreachable`.
- Contrato JSON `contract_version: 1` en una linea, con `parse_error` separado de
  `findings` y `length` en caracteres.
- Codigos de salida 0/1/2, `--strict`, `--rules` y lectura por stdin.
- Limites de entrada para acotar la recursion: 2000 lineas, 65536 caracteres, 2048 por
  linea y 128 argumentos.
- Nueve fixtures con su JSON esperado.
- Extension de VS Code con diagnosticos al abrir y guardar, resaltado TextMate,
  configuracion del lenguaje, icono y binario incluido en el paquete.
- `scripts/check.sh` con cinco pasos, incluido el de que el linter no se queje de si
  mismo, y `scripts/package.sh` para generar el `.vsix`.
- `docs/design.md` con el contrato y `docs/mirror.md` con la politica de espejo.

### Notas

- Faltan `unused-let`, `shadowing` y `global-mutable`: necesitan tabla de simbolos y
  rustito todavia no tiene listas.
- Sin arreglo automatico, sin modo carpeta y sin supresion por comentarios.
