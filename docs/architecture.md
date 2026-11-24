# Arquitectura

Alcance: hackaton, un negocio, un caso de taller con anticipo y saldo.

## Límites

- `packages/domain` (`@yacayo/domain`): dominio puro, sin I/O.
- `packages/application` (`@yacayo/application`): casos de uso; depende de domain y de interfaces.
- `packages/contracts` (`@yacayo/contracts`): contratos compartidos.
- `packages/adapters/*` (`@yacayo/adapter-kapso`, `-pey`, `-llm`, `-mongo`): implementaciones de proveedores tras interfaces.
- `packages/config` (`@yacayo/config`): configuración tipada; sin secretos en el repo.
- `apps/api`, `apps/worker`, `apps/web`: ejecutables; componen adaptadores.
- `testing/mocks`, `testing/e2e`: dobles y pruebas de extremo a extremo.

Los proveedores nunca se importan desde domain ni application.

## Estado

Solo esqueletos (YC-01). Ver [roadmap](roadmap.md) y [flujo Git](git-workflow.md).
