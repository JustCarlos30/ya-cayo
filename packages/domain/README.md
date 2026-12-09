# @yacayo/domain

> Tipos y reglas puras: catálogo de plantillas, modos y estados de trabajo. Sin E/S.

**Capa:** dominio · **Depende de:** nada · **Vista:** [paquetes](../../docs/diagramas/paquetes.svg) · **Decisión:** [0002](../../docs/decisiones/0002-clean-architecture.md)

| Export | Qué es |
| --- | --- |
| `templates`, `TemplateName`, `isTemplateName` | Catálogo de plantillas de cita (`recordatorio`, `confirmacion`) y sus textos de preview |
| `TestMode` | `preview` o `live` |
| `TemplateJob`, `JobOutcome` | Trabajo de plantilla y su resultado |

Archivo: [`src/index.ts`](src/index.ts). No importa ningún otro paquete ni APIs de Node.
