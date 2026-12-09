# 0007 · Un pago solo está verificado con webhook firmado **y** consulta activa

- **Estado:** vigente
- **Vista:** [estados del cobro](../diagramas/cobro-estados.svg) · [pey](../integraciones/pey.md)

## Decisión

Un cobro pasa a `verified` solo con las dos pruebas:

1. Webhook `codi.pn.payment_received` con firma Standard Webhooks válida, `webhook-timestamp` dentro de 300 s y `apiKeyId`/`bankAccountId` de la cuenta configurada.
2. `GET /transaction/{id}` con `PAID` y el mismo ID, importe, moneda MXN, tipo CoDi y `payableType` `API_CODI_PN`.

## Consecuencias

- Una captura, un clic, el «Confirmo» del paciente o el LLM nunca acreditan un pago.
- Una diferencia de importe (comisiones, propinas) no se acredita por aproximación; una consulta `PENDING` se reintenta.
- La acreditación es un compare-and-set con `transactionKey` único; los eventos se deduplican por hash de `webhook-id`.

## Evidencia

[`packages/adapters/pey/src/client.ts`](../../packages/adapters/pey/src/client.ts) · [`packages/domain/src/payments/match.ts`](../../packages/domain/src/payments/match.ts) · [`packages/adapters/mongo/src/payments/events.ts`](../../packages/adapters/mongo/src/payments/events.ts)
