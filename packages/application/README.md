# @yacayo/application

> Casos de uso y puertos. Coordina el trabajo sin saber de HTTP, Mongo ni proveedores.

**Capa:** aplicación · **Depende de:** `domain` · **Vistas:** [paquetes](../../docs/diagramas/paquetes.svg), [cobro-estados](../../docs/diagramas/cobro-estados.svg) · **Decisión:** [0002](../../docs/decisiones/0002-clean-architecture.md)

| Archivo | Casos de uso | Puertos |
| --- | --- | --- |
| [`src/business-access.ts`](src/business-access.ts) | Emisión y canje de acceso | `BusinessAuthStore` |
| [`src/operator-chat.ts`](src/operator-chat.ts) | `processNextOperatorCommand` (revalida grant antes de efectos y de responder) | `OperatorChatStore` |
| [`src/template-execution.ts`](src/template-execution.ts) | `enqueueTemplateTest`, `processNextTemplate`, `templateOutcome` | `TemplateStore`, `TemplateSender` |
| [`src/test-replies.ts`](src/test-replies.ts) | `recordTestReply` | `TestReplyStore` |
| [`src/operations.ts`](src/operations.ts) | `parseOperation`, `executeOperation`: gramática de comandos de pacientes y cobros | — |
| [`src/payments.ts`](src/payments.ts) | `reconcilePayment`, `runPaymentMaintenance`, `PaymentStatus` | `PaymentGateway`, `PaymentStore` |

Todo se prueba con puertos falsos (`pnpm --filter @yacayo/application test`). Reglas de negocio: [Cobros](../../docs/sistema/cobros.md), [ADRs](../../docs/decisiones/README.md).
