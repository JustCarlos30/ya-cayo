# @yacayo/adapter-pey

> Cobros CoDi con pey: push de un intento, consulta activa y verificación del webhook firmado.

**Capa:** adaptador · **Depende de:** `application` · **Vista:** [estados del cobro](../../../docs/diagramas/cobro-estados.svg) · **Contrato:** [pey](../../../docs/integraciones/pey.md) · **Decisiones:** [0004](../../../docs/decisiones/0004-un-intento-sin-reintento.md), [0007](../../../docs/decisiones/0007-pago-verificado.md)

| Export | Qué hace |
| --- | --- |
| `createPeyGateway` | `POST /codi/pn` (un intento, `expiration: 600`, `metadata.chargeId`) y `GET /transaction/{id}`. Incierto → `unknown`. |
| `createPeyReceiver` | Standard Webhooks sobre los bytes originales, tolerancia 300 s, cuenta y API key esperadas. |
| `createPreviewPeyGateway` | Simulación para `preview` y E2E; no representa dinero. |

Archivos: [`src/client.ts`](src/client.ts) (push y consulta), [`src/webhook.ts`](src/webhook.ts) (firma) y [`src/mapping.ts`](src/mapping.ts).
