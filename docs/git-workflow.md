# Flujo Git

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

El orden lo impone [`promotion.yml`](../.github/workflows/promotion.yml). Los PR de forks solo pueden ir a `develop`.

## Reglas

- Una rama `feature/*` y un PR por feature.
- Un commit final atómico por feature, con Conventional Commits.
- Prohibido `Co-Authored-By` (lo valida commitlint y el CI).
- Sin auto-merge: la integración requiere revisión y aprobación humana.
- Los checks y el executor no crean commits ni PR ni modifican HEAD.
- Sin secretos en el repositorio.

## Qué revisar cuando cambia un flujo

- **Arquitectura:** comprobar en los imports la [regla de dependencias](architecture.md#dependencias-de-código-clean-architecture). Un caso de uso nuevo debe poder probarse con sus puertos, sin red ni base de datos.
- **Dos vistas con Archify:** documentar el [flujo técnico](archify/sistema.html) (entrada, servicios, decisiones y resultado) y el [recorrido del usuario](archify/mariana.html) (quién actúa, qué ve y qué hace si algo falla). Actualizar la especificación JSON y regenerar solo las vistas afectadas según la [guía visual](archify/README.md#actualizar-una-vista). El Markdown puede conservar un resumen Mermaid para lectura directa en GitHub.
- **Vigencia:** actualizar la vista afectada en el mismo PR que cambia el comportamiento. Marcar cada diagrama como **Implementado** o **Propuesto** y contrastar el primero con el código o una prueba. Una IA puede redactar el diagrama; la referencia para revisarlo es el comportamiento del sistema.
- **Cobertura:** señalar el [E2E por impacto](e2e.md) y qué resultado del usuario detectaría la regresión. Si se amplía el comportamiento, ajustar la aserción o incorporar el nuevo recorrido al selector.
- **Persistencia:** al crear o modificar una colección, revisar el [estándar de modelos, índices y seguridad](modelos.md), incluyendo aislamiento por empresa, transiciones, datos sensibles y retención.
- **CybOps:** revisar el [resultado de seguridad](../SECURITY.md) y cualquier alerta de código. No incorporar secretos a ejemplos, PR o evidencias y no ignorar un hallazgo alto/crítico para poder entregar.
