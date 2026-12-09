# Git y CI

> Cómo se integra un cambio y qué corre antes de que llegue a `main`.

![Checks por cambio](../diagramas/ci.svg)

[Vista interactiva](../diagramas/ci.html)

## Ramas protegidas

| Rama | Qué es | Recibe PR desde |
| --- | --- | --- |
| `develop` | Integración diaria | `feature/*`, `fix/*`, `chore/*`, `docs/*`, `refactor/*`, `test/*`, `ci/*`, `perf/*`, `build/*`, `hotfix/*`, `dependabot/*` y `main` (para regresar un hotfix) |
| `sbx` | Sandbox: lo que se prueba contra servicios reales antes de producción | `develop` o `hotfix/*` |
| `main` | Producción; el workflow `release` solo despliega desde aquí | `sbx` o `hotfix/*` |

Las tres tienen la misma protección y **no hay excepciones, ni siquiera para administradores**:

- Solo se cambian por PR; no se puede hacer push directo, force-push ni borrarlas.
- Antes del merge deben pasar `checks` (lint, tipos, build, tests y commitlint), `e2e`, `CybOps / resultado` y `promotion` (orden de ramas), con la rama actualizada contra su destino.
- CodeQL bloquea el merge si el PR introduce una alerta alta o crítica.
- Toda conversación del PR debe quedar resuelta.
- Merge commit o squash; nada de rebase.

El orden `feature/* → develop → sbx → main` lo impone [`promotion.yml`](../../.github/workflows/promotion.yml). Los PR de forks solo pueden ir a `develop`.

## Reglas

- Rama `feature/*` (o `docs/*`, `fix/*`) y un PR por cambio hacia `develop`, con un commit final atómico en [Conventional Commits](https://www.conventionalcommits.org/).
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
| [`promotion.yml`](../../.github/workflows/promotion.yml) | PR a `develop`, `sbx` o `main` | Rechaza ramas de origen fuera del orden de promoción. |
| [`e2e.yml`](../../.github/workflows/e2e.yml) | PR (por impacto), nightly y manual (todo) | [E2E](e2e.md). |
| [`cybops.yml`](../../.github/workflows/cybops.yml) | PR, push a `main`, semanal y manual | Gitleaks siempre; CodeQL, Trivy y suites de Mongo real según impacto; check agregado «CybOps / resultado». Ver [SECURITY](../../SECURITY.md). |
| [`infra.yml`](../../.github/workflows/infra.yml) | PR que toca `infra/`, `scripts/aws/`, `release.yml` o [AWS](aws.md) | `terraform fmt`, `validate` y pruebas. |

## Qué revisar en un PR que cambia un flujo

- **Arquitectura:** imports contra el [mapa de paquetes](../diagramas/paquetes.svg); el caso de uso se prueba sin red ni base de datos.
- **Diagramas:** actualizar el spec afectado en [`docs/diagramas`](../diagramas/README.md), regenerar HTML y SVG y pasar `pnpm docs:check`. Marcar como «Propuesto» lo no implementado.
- **Decisiones:** si cambia una regla de [`docs/decisiones`](../decisiones/README.md), añadir un ADR nuevo.
- **Cobertura:** nombrar el [E2E](e2e.md) y la aserción que detectaría la regresión.
- **Persistencia:** revisar [datos](../sistema/datos.md#para-un-modelo-nuevo).
- **CybOps:** no ignorar un hallazgo alto o crítico para entregar.
