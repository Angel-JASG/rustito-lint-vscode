# rustito-lint-vscode

Linter rápido y modular para el lenguaje .rito, compilado en Rust y expuesto como un binario CLI que genera reportes en JSON. Diseñado para integrarse fácilmente en editores de código (como VS Code) mediante un contrato basado en JSON versionado.

## Estado

El repo esta en fase de plan. El linter se escribira en `rito/ritolint.rito` y se
compilara con rustito `98c08f5` o posterior. El oraculo Rust que describia el plan
original no esta en este remoto; los fixtures y su JSON esperado son el contrato.

- [Plan adaptado para ritolint en rustito](docs/ritolint-plan.md)
