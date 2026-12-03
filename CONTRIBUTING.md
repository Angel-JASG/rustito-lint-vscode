# Contribuir

## Antes de tocar nada

```
./scripts/check.sh
```

Cinco pasos: `rustito check`, compilar, comparar los nueve fixtures, exigir que el linter
no se queje de si mismo y compilar la extension. Si la puerta no pasa, no empieces.

Necesita rustito con las primitivas de E/S (`98c08f5` o posterior) en `PATH`, en `RUSTITO`
o en `../rustito/target/debug/rustito`.

## Anadir una regla

1. Escribe la funcion en `rito/ritolint.rito` y llamala donde tengas el token.
2. Registra el id en `validate_rules` y en `RULES`.
3. Anade un fixture en `tests/fixtures/` con su `.json`.
4. Documentala en `docs/design.md`.

Si la regla necesita recordar nombres ya vistos, para: sin listas no se puede.

## Cambiar una regla

El `.json` de cada fixture es la salida exacta. Un cambio de mensaje, columna o longitud
obliga a actualizar el fixture en el mismo commit. No se relaja un test para que pase.

## El linter se lintea a si mismo

El paso 4 de la puerta exige `findings: []` sobre `rito/ritolint.rito`. Si tu cambio
introduce un aviso en el propio fuente, la puerta falla. Los globales van en
UPPER_SNAKE_CASE; lo demas, en snake_case.

## Estilo

- Mensajes de la CLI y del JSON en ingles, como los diagnosticos de rustito.
- Documentacion en espanol, sin tildes, para que el diff sea ASCII.
- Commits en espanol con prefijo (`feat:`, `fix:`, `docs:`, `chore:`).
- Sin `git push --force` ni reescritura de historial. El push lo hace el agente de
  release con confirmacion.
