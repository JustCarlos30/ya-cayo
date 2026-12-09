# 0004 · Efectos externos: un intento y `unknown` sin reintento

- **Estado:** vigente
- **Vista:** [estados del cobro](../diagramas/cobro-estados.svg) · [mensajería](../diagramas/mensajeria.svg)

## Decisión

Cada envío a Kapso y cada creación de cobro en pey hace **un solo POST**. El cobro pasa atómicamente de `draft` a `sending` antes del POST. Un 5xx, timeout o respuesta incompleta se registra como `unknown` y nunca se reenvía automáticamente; un trabajo que queda en `processing` tras una caída tampoco se reclama de nuevo.

## Por qué

Un reintento ciego puede duplicar un mensaje al paciente o, peor, un cobro.

## Consecuencias

- Un cobro incierto solo se recupera si llega un evento firmado con su `chargeId` y la consulta activa lo confirma ([0007](0007-pago-verificado.md)).
- Ante `unknown`, la operadora revisa el chat o el proveedor antes de crear otra propuesta.

## Evidencia

[`packages/adapters/pey/src/client.ts`](../../packages/adapters/pey/src/client.ts) · [`packages/adapters/kapso/src/template-sender.ts`](../../packages/adapters/kapso/src/template-sender.ts) · [`packages/application/src/operations/handlers/charges.ts`](../../packages/application/src/operations/handlers/charges.ts) · [`packages/application/src/use-cases/template-outcome.ts`](../../packages/application/src/use-cases/template-outcome.ts)
