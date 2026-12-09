# 0010 · Kapso por REST directo y webhook `kapso` v2

- **Estado:** vigente
- **Vista:** [mensajería](../diagramas/mensajeria.svg) · [Kapso](../integraciones/kapso.md)

## Decisión

Se usa el REST documentado (`/meta/whatsapp/v24.0/{phone_number_id}/messages`), no el SDK, para controlar que cada envío sea un solo intento ([0004](0004-un-intento-sin-reintento.md)). Solo el worker envía mensajes. El webhook entrante es formato `kapso`, payload v2, sin buffering, con HMAC-SHA256 sobre los bytes recibidos y deduplicación por `X-Idempotency-Key`. La API solo tiene el secreto de firma; la API key de envío vive en el worker.

## Evidencia

[`packages/adapters/kapso/src/template-sender.ts`](../../packages/adapters/kapso/src/template-sender.ts) · [`packages/adapters/kapso/src/receiver.ts`](../../packages/adapters/kapso/src/receiver.ts)
