# Espejo en GitHub

## Regla

El canon es Kitzuna:

```
https://git.alpyr.net/Angel-JASG/rustito-lint-vscode
```

GitHub es un **espejo de solo lectura**. Las incidencias, los pull requests y las
discusiones viven en Kitzuna. GitHub no es el lugar para reportar fallos.

## Remotos

```
origin  https://git.alpyr.net/Angel-JASG/rustito-lint-vscode.git
github  https://github.com/Angel-JASG/rustito-lint-vscode.git
```

El remoto `github` esta previsto pero no se crea hasta confirmar la ruta exacta del
repositorio. No se adivina una URL.

Para darlo de alta:

```
git remote add github https://github.com/Angel-JASG/rustito-lint-vscode.git
git remote -v
```

## Procedimiento

1. Confirma que la rama esta limpia y que `./scripts/check.sh` pasa.
2. Trae el canon:

```
git fetch origin
git checkout main
git pull --ff-only origin main
```

3. Publica en el canon. Lo hace el agente de release con confirmacion explicita:

```
git push origin main
```

4. Espeja a GitHub:

```
git push github main
```

5. Comprueba que los dos remotos apuntan al mismo commit:

```
git rev-parse origin/main github/main
```

Si los hashes no coinciden, el espejo esta atrasado. No se corrige con fuerza bruta.

## Ajustes manuales en GitHub

Se hacen una vez y no se pueden versionar:

1. Desactivar Issues en Settings, Features, Issues.
2. Desactivar Pull requests y Discussions.
3. Poner en la descripcion: `Espejo de https://git.alpyr.net/Angel-JASG/rustito-lint-vscode`.
4. Revisar que la rama por defecto es `main`.

`.github/ISSUE_TEMPLATE/config.yml` redirige las incidencias a Kitzuna, pero no sustituye
a desactivar Issues.

## Que no se hace

- No `git push --force`.
- No se borra el historial del espejo.
- No se aceptan pull requests en GitHub.
- No se publican releases en GitHub como fuente de verdad.
