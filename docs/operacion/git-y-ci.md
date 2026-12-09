# Git y CI

> Cómo se integra un cambio y qué corre antes de que llegue a `main`.

![Checks por cambio](../diagramas/ci.svg)

[Vista interactiva](../diagramas/ci.html)

## Reglas

- Rama `feature/*` (o `docs/*`, `fix/*`) y un PR por cambio, con [Conventional Commits](https://www.conventionalcommits.org/).
- Prohibido `Co-Authored-By`: lo bloquean [commitlint](../../commitlint.config.cjs) y el CI.
- Sin auto-merge: requiere revisión y aprobación humana.
- Sin secretos en el repositorio, ejemplos, PR ni evidencias.

## Local

[lefthook](../../lefthook.yml) se instala con `pnpm install`: Biome sobre los archivos staged en `pre-commit` y commitlint en `commit-msg`. Antes de abrir un PR:

```sh
pnpm check        # lint, typecheck, build, test, tests de scripts y docs:check
pnpm e2e:plan     # qué E2E selecciona el diff
```

## CI

| Workflow | Cuándo | Qué corre |
| --- | --- | --- |
| [`pr.yml`](../../.github/workflows/pr.yml) | Todo PR | Lint, typecheck, build, tests, tests de scripts, `docs:check`, commitlint y bloqueo de `Co-Authored-By`. |
| [`e2e.yml`](../../.github/workflows/e2e.yml) | PR (por impacto), nightly y manual (todo) | [E2E](e2e.md). |
| [`cybops.yml`](../../.github/workflows/cybops.yml) | PR, push a `main`, semanal y manual | Gitleaks siempre; CodeQL, Trivy y suites de Mongo real según impacto; check agregado «CybOps / resultado». Ver [SECURITY](../../SECURITY.md). |
| [`infra.yml`](../../.github/workflows/infra.yml) | PR que toca `infra/`, `scripts/gcp/` o [GCP](gcp.md) | `terraform fmt`, `validate` y pruebas. |

## Qué revisar en un PR que cambia un flujo

- **Arquitectura:** imports contra el [mapa de paquetes](../diagramas/paquetes.svg); el caso de uso se prueba sin red ni base de datos.
- **Diagramas:** actualizar el spec afectado en [`docs/diagramas`](../diagramas/README.md), regenerar HTML y SVG y pasar `pnpm docs:check`. Marcar como «Propuesto» lo no implementado.
- **Decisiones:** si cambia una regla de [`docs/decisiones`](../decisiones/README.md), añadir un ADR nuevo.
- **Cobertura:** nombrar el [E2E](e2e.md) y la aserción que detectaría la regresión.
- **Persistencia:** revisar [datos](../sistema/datos.md#para-un-modelo-nuevo).
- **CybOps:** no ignorar un hallazgo alto o crítico para entregar.
