# Kapso (WhatsApp)

> El contrato de Kapso del que depende el código: webhooks entrantes, envío y plantillas.

![Secuencia de mensajería](../diagramas/mensajeria.svg)

Decisión: [0010](../decisiones/0010-kapso-rest.md) · Paquete: [`@yacayo/adapter-kapso`](../../packages/adapters/kapso/README.md) · Fuente: [docs.kapso.ai](https://docs.kapso.ai), revisado el 7 dic 2026.

## Webhook entrante

- Se configura por número: formato `kapso`, payload **v2**, **sin buffering**, evento `whatsapp.message.received`, destino `https://TU-ORIGEN/webhooks/kapso`. ([overview](https://docs.kapso.ai/docs/platform/webhooks/overview.md))
- Headers: `X-Webhook-Event`, `X-Webhook-Signature`, `X-Idempotency-Key`, `X-Webhook-Payload-Version`, `X-Webhook-Batch`.
- Firma: HMAC-SHA256 hex del **cuerpo crudo** con el secreto; se compara en tiempo constante. ([security](https://docs.kapso.ai/docs/platform/webhooks/security.md))
- Reintentos de Kapso a ~10 s y ~40 s (3 intentos): responder rápido y procesar en cola. ([advanced](https://docs.kapso.ai/docs/platform/webhooks/advanced.md))
- Campos usados ([message-events](https://docs.kapso.ai/docs/platform/webhooks/message-events.md)):
  - texto: `message.type="text"`, `message.text.body`
  - audio, imagen, documento: `message.<tipo>.id`, `caption`, `message.kapso.media_url`
  - siempre: `conversation{id, phone_number}`, `phone_number_id`
  - puede llegar `business_scoped_user_id` en lugar de `phone_number`/`from`.

## Envío

- REST: `POST https://api.kapso.ai/meta/whatsapp/v24.0/{phone_number_id}/messages`, header `X-API-Key`, cuerpo en formato Meta. Sin reintentos automáticos ni redirecciones. ([buttons](https://docs.kapso.ai/docs/whatsapp/send-messages/buttons.md))
- Solo el worker tiene la API key.

## Plantillas

- Revisión de Meta hasta 24 h; estados `PENDING`, `APPROVED`, `REJECTED`, `DISABLED`. ([lifecycle](https://docs.kapso.ai/docs/whatsapp/templates/lifecycle.md))
- Recordatorios de cita y cobro: categoría UTILITY, sin variables.
- El mensaje del usuario abre o renueva la ventana de 24 h; enviar una plantilla no la abre.
- El **sandbox no envía plantillas**: hace falta un número de producción ([guía del sandbox](https://docs.kapso.ai/docs/how-to/whatsapp/use-sandbox-for-testing.md)).

## Contactos

Kapso no busca contactos por nombre: el emparejamiento nombre → teléfono se hace en el servidor ([0006](../decisiones/0006-lotes-y-destinatarios.md)).

## Código

| Archivo | Qué hace |
| --- | --- |
| [`packages/adapters/kapso/src/receiver.ts`](../../packages/adapters/kapso/src/receiver.ts) | Firma y lectura del payload |
| [`packages/adapters/kapso/src/template-sender.ts`](../../packages/adapters/kapso/src/template-sender.ts) | Envío REST |
| [`packages/adapters/kapso/src/media.ts`](../../packages/adapters/kapso/src/media.ts) | Descarga de medios |
| [`packages/adapters/kapso/src/operator-decoder.ts`](../../packages/adapters/kapso/src/operator-decoder.ts) | Comandos de operadora |
