# pey (CoDi)

> El contrato de pey del que depende el código: push CoDi, consulta y webhook firmado.

![Estados del cobro](../diagramas/cobro-estados.svg)

Decisiones: [0004](../decisiones/0004-un-intento-sin-reintento.md), [0007](../decisiones/0007-pago-verificado.md), [0008](../decisiones/0008-vencimiento-local.md) · Paquete: [`@yacayo/adapter-pey`](../../packages/adapters/pey/README.md) · Fuente: [docs.pey.mx](https://docs.pey.mx), [OpenAPI](https://docs.pey.mx/openapi.json), revisado el 7 dic 2026.

## API (`https://api.pey.mx`)

- `POST /codi/pn` → `transactionId` (ULID) y `codiId` (folio Banxico). Teléfono del pagador de 10 dígitos, `numRef` ≤ 7 dígitos, expiración mínima 360 s, máximo $1,000,000 MXN.
- `GET /transaction/{id}` → `status` (`PENDING` | `PAID`), `amount`, `amountBreakdown`, `payableType` (`API_CODI_PN`), `datePaid`, `metadata`. No hay búsqueda por `numRef` ni enlace a CEP.

**Lo que fija el código:** `expiration: 600` s; `metadata.chargeId` al crear, que regresa como `metadata.externalMetadata.chargeId`; `numRef` derivado del ID del cobro; un solo POST.

## Webhook `codi.pn.payment_received`

- Payload: `amount`, `apiKeyId`, `bankAccountId`, `concept`, `datePaid` (unix s), `numRef`, `transactionId`, `type`, `metadata` (CLABE y `bankCode` del pagador, `trackingKey`, `externalMetadata`). ([pn](https://docs.pey.mx/docs/webhooks/codi/pn/))
- Firma [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md): `webhook-id`, `webhook-timestamp`, `webhook-signature` (`v1,<base64>`), HMAC-SHA256 sobre `id.timestamp.body` con secreto `whsec_…`. El código la verifica a mano sobre los bytes originales (sin el paquete `standardwebhooks`), con tolerancia de 300 s.
- Un webhook por API key. **No hay** eventos de vencido ni rechazado: el vencimiento se decide localmente ([0008](../decisiones/0008-vencimiento-local.md)).

## Código

| Archivo | Qué hace |
| --- | --- |
| [`packages/adapters/pey/src/client.ts`](../../packages/adapters/pey/src/client.ts) | Gateway (push, consulta) y receptor del webhook |
| [`apps/api/src/http/routes/pey-webhook.ts`](../../apps/api/src/http/routes/pey-webhook.ts) | Ruta `POST /webhooks/pey` |
| [`packages/application/src/use-cases/reconcile-payment.ts`](../../packages/application/src/use-cases/reconcile-payment.ts) | Conciliación |
