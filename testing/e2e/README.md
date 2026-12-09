# @yacayo/e2e

> Recorridos E2E sobre un stack Docker Compose aislado, con WhatsApp y pey simulados.

**Vista:** [E2E por impacto](../../docs/diagramas/e2e.svg) · **Política:** [E2E](../../docs/operacion/e2e.md)

| Archivo | Recorrido |
| --- | --- |
| [`business-access.mjs`](business-access.mjs) | `business-access`: Entrar, canje, cuota, comandos, 404 con cookie, Salir |
| [`preview-templates.mjs`](preview-templates.mjs) | `templates` |
| [`kapso-replies.mjs`](kapso-replies.mjs) | `kapso-replies` |
| [`support/operator-chat.mjs`](support/operator-chat.mjs) | Webhooks firmados de operadora y paciente |
| [`support/payments.mjs`](support/payments.mjs) | Recorrido de cobro completo |
| [`support/payment-store.mjs`](support/payment-store.mjs) | Concurrencia y unicidad del store de pagos en Mongo real |

No se ejecutan directamente: los lanza [`scripts/e2e/run.mjs`](../../scripts/e2e/run.mjs) con `pnpm e2e`.
