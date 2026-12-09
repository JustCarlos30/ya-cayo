# 0008 · El vencimiento se decide localmente y un pago tardío cuenta

- **Estado:** vigente
- **Vista:** [estados del cobro](../diagramas/cobro-estados.svg)

## Contexto

pey no envía eventos de cobro vencido ni rechazado.

## Decisión

Tras `expiresAt` + 60 s el worker consulta pey; solo si sigue `PENDING` marca el cobro `expired`. Un cobro `expired` todavía puede acreditarse si después llega evidencia completa ([0007](0007-pago-verificado.md)). Vencido no significa dinero perdido, rechazo bancario ni fraude.

## Evidencia

[`packages/application/src/use-cases/run-payment-maintenance.ts`](../../packages/application/src/use-cases/run-payment-maintenance.ts) · [`packages/adapters/mongo/src/payments/lifecycle.ts`](../../packages/adapters/mongo/src/payments/lifecycle.ts)
