# @yacayo/worker

> Proceso de fondo: reclama trabajo de Mongo, revalida el grant y produce los efectos externos.

**Capa:** composición · **Depende de:** `application`, `config`, `adapter-kapso`, `adapter-mongo`, `adapter-pey`, `adapter-cep`, `adapter-llm` · **Vistas:** [sistema](../../docs/diagramas/sistema.svg), [mensajería](../../docs/diagramas/mensajeria.svg), [cobro](../../docs/diagramas/cobro.svg)

| Tarea | Detalle |
| --- | --- |
| Emitir enlaces de acceso | [Acceso](../../docs/sistema/acceso.md) |
| Ejecutar comandos de operadora y plantillas | [Mensajería](../../docs/sistema/mensajeria.md) |
| Propuestas con LLM, push CoDi, conciliación, vencimiento, «¡Ya cayó!», recordatorios y CEP | [Cobros](../../docs/sistema/cobros.md) |

Es el único proceso con credenciales de envío (`KAPSO_API_KEY`, `PEY_API_KEY`, `LLM_API_KEY`). No expone puertos; en GCP corre como Worker Pool.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| [`src/main.ts`](src/main.ts) | Composición y bucle |
| [`src/business-access.ts`](src/business-access.ts) | Emisión del enlace de un uso |
| [`src/payments.ts`](src/payments.ts) | Medios, LLM, CEP y mantenimiento de cobros |

## Scripts

`pnpm --filter @yacayo/worker build | typecheck | lint | test | start`. Imagen: [`Dockerfile`](Dockerfile).
