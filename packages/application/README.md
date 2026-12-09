# @yacayo/application

> Casos de uso y puertos. Coordina el trabajo sin saber de HTTP, Mongo ni proveedores.

**Capa:** aplicación · **Depende de:** `domain` · **Vistas:** [paquetes](../../docs/diagramas/paquetes.svg), [cobro-estados](../../docs/diagramas/cobro-estados.svg) · **Decisión:** [0002](../../docs/decisiones/0002-clean-architecture.md)

| Carpeta | Qué contiene |
| --- | --- |
| [`src/ports/`](src/ports) | Una interfaz por puerto: `BusinessAuthStore`, `OperatorChatStore`, `TemplateStore`, `TemplateSender`, `TestReplyStore`, `PaymentStore`, `PaymentGateway`. |
| [`src/use-cases/`](src/use-cases) | Un caso de uso por archivo: `processNextOperatorCommand` (revalida grant antes de efectos y de responder), `enqueueTemplateTest`, `processNextTemplate`, `templateOutcome`, `recordTestReply`, `reconcilePayment`, `runPaymentMaintenance`. |
| [`src/operations/`](src/operations) | Gramática de comandos de WhatsApp: tipo `Operation`, `parseOperation`, ayuda, `executeOperation`, `memoryProblem` y un handler por grupo (`drafts`, `charges`, `patients`, `schedule`). |

**Asistente ([0014](../../docs/decisiones/0014-asistente-multiaccion.md)):** puertos `AssistantStore` y `Planner`; casos de uso `planFromMessage` (mensaje → plan numerado), `executeAssistantOperation` (`Aprobar todo`/`1,3`, `Recuerda`, `Memoria`, `Olvida`) y el catálogo `ASSISTANT_SKILLS` de solo lectura con `ASSISTANT_PERSONA`.

**Conexiones ([0015](../../docs/decisiones/0015-conexiones-oauth.md)):** puertos `ConnectionStore`, `TokenCipher`, `OAuthProvider` y `ConnectedSkill`; casos de uso `requestConnection`, `startConnection`, `completeConnection`, `accessToken` y `disconnect` en [`use-cases/connections.ts`](src/use-cases/connections.ts).

Todo se prueba con puertos falsos (`pnpm --filter @yacayo/application test`). Reglas de negocio: [Cobros](../../docs/sistema/cobros.md), [ADRs](../../docs/decisiones/README.md).
