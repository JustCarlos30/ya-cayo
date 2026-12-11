# pey (CoDi)

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero)

Investigado el 2026-12-07 contra `https://docs.pey.mx`. **[V]** verificado, **[I]** inferido.

## Webhook `codi.pn.payment_received`

- **[V]** Payload: `amount`, `apiKeyId`, `bankAccountId` (si se envió al crear), `concept`, `datePaid` (unix s), `numRef`, `transactionId` (ULID), `type`, `metadata`. ([pn](https://docs.pey.mx/docs/webhooks/codi/pn/))
- **[V]** `metadata`: CLABE del pagador, `bankCode` (5 dígitos, banco del pagador), `accountType`, `description`, `trackingKey`, `externalMetadata`. ([metadata](https://docs.pey.mx/docs/types/metadata-response/))
- **[V]** Únicos webhooks: pago recibido QR, pago recibido push, cambio de estado de link de pago, cuenta bancaria actualizada. **No hay** expirado ni rechazado. ([webhooks](https://docs.pey.mx/docs/category/webhooks/))
- **[V]** Firma Standard Webhooks: headers `webhook-id` (idempotencia), `webhook-timestamp`, `webhook-signature` (`v1,<base64>`); HMAC-SHA256 sobre `id.timestamp.body` con secreto `whsec_…`. En Node: `new Webhook(secret).verify(rawBody, headers)` del paquete `standardwebhooks`. Un webhook por API key; secreto rotable; "Webhook Logs" en el portal. ([intro](https://docs.pey.mx/docs/webhooks/introduction/), [spec](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md))
- **[—]** Política de reintentos no documentada.

## API (`https://api.pey.mx`, [OpenAPI](https://docs.pey.mx/openapi.json))

- **[V]** `POST /codi/pn` → `transactionId`, `codiId` (folio CoDi de Banxico, 20 dígitos). `numRef` opcional, ≤7 dígitos, default `"0"`. Teléfono del pagador de 10 dígitos; expiración mínima 360 s; máximo $1,000,000 MXN.
- **[V]** `GET /transaction/{id}`, `GET /transaction/api-key` (páginas de 80), `GET /transaction/bank-account/{id}`, `GET /transaction/codi/qr/{id}`.
- **[V]** La transacción trae `status` (`PENDING` | `PAID`), `amount`, `amountBreakdown`, `payableType` (`API_CODI_PN`), `payableId`, `datePaid`, `metadata` (con `trackingKey`). Sin búsqueda por `numRef`, sin enlace a CEP.

## Banxico y mismo banco

- **[V]** Interbancario: la orden CoDi viaja por SPEI con clave de rastreo. Mismo banco: transferencia interna y "aviso de procesamiento" a Banxico ≤6 s; no hay orden SPEI. ([Circular 14/2017 mod. 1/2022](https://www.banxico.org.mx/marco-normativo/normativa-emitida-por-el-banco-de-mexico/circular-14-2017/%7BB7A348C0-BD88-34CD-14B6-69F1D310BD55%7D.pdf))
- **[I]** Mismo banco → sin CEP; no hay consulta pública del estado del mensaje de cobro.

## Implementación en el repositorio

`packages/adapters/pey` implementa creación push, consulta activa y verificación
Standard Webhooks sobre bytes originales. API recibe `/webhooks/pey`; worker
concilia eventos persistidos. ID de cuenta y API son configuración del servidor.
El intento incierto de creación no se reintenta. Ver el [recorrido y sus
invariantes](../flujos-whatsapp.md), incluida la política conservadora de importes
con comisiones/propinas y la simulación aislada.
