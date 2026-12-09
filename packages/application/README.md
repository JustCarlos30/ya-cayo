# @yacayo/application

> Casos de uso y puertos. Coordina el trabajo sin saber de HTTP, Mongo ni proveedores.

**Capa:** aplicación · **Depende de:** `domain` · **Vistas:** [paquetes](../../docs/diagramas/paquetes.svg), [cobro-estados](../../docs/diagramas/cobro-estados.svg) · **Decisión:** [0002](../../docs/decisiones/0002-clean-architecture.md)

| Carpeta | Qué contiene |
| --- | --- |
| [`src/ports/`](src/ports) | Una interfaz por puerto: `BusinessAuthStore`, `OperatorChatStore`, `TemplateStore`, `TemplateSender`, `TestReplyStore`, `PaymentStore`, `PaymentGateway`. |
| [`src/use-cases/`](src/use-cases) | Un caso de uso por archivo: `processNextOperatorCommand` (revalida grant antes de efectos y de responder), `enqueueTemplateTest`, `processNextTemplate`, `templateOutcome`, `recordTestReply`, `reconcilePayment`, `runPaymentMaintenance`. |
| [`src/operations/`](src/operations) | Gramática de comandos de WhatsApp: tipo `Operation`, `parseOperation`, ayuda, `executeOperation` y un handler por grupo (`drafts`, `charges`, `patients`, `schedule`). |

Todo se prueba con puertos falsos (`pnpm --filter @yacayo/application test`). Reglas de negocio: [Cobros](../../docs/sistema/cobros.md), [ADRs](../../docs/decisiones/README.md).
