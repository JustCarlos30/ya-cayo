# Kapso (WhatsApp)

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero)

Investigado el 2026-12-07 contra `https://docs.kapso.ai`. **[V]** verificado en docs, **[I]** inferido, **[—]** los docs no lo dicen.

## Decisiones

- Demo 1:1: número **sandbox** compartido (incluido en todos los planes). **[V]** Requiere una sesión activada por el probador. Admite texto, interactivos y webhooks, pero **no** envío de plantillas, sincronización desde WhatsApp ni múltiples destinatarios. El paso con plantilla o varios pacientes del guion requiere un número de producción; la coexistencia queda como opción de producto. ([guía del sandbox](https://docs.kapso.ai/docs/how-to/whatsapp/use-sandbox-for-testing.md))
- Servidor: SDK `@kapso/whatsapp-cloud-api`, no el MCP. El MCP (`https://api.kapso.ai/mcp`) es para operar el proyecto.
- La [primera prueba de plantillas](../prueba-plantillas.md) usa el REST documentado en lugar del SDK para controlar que cada prueba haga un solo intento; solo el worker envía mensajes.
- Webhook tipo `kapso`, payload v2, **sin buffering**.
- Responder 200 en < 10 s y procesar el agente después (cola). Dedupe por `X-Idempotency-Key`.
- Orden con pacientes en producción: plantilla de recordatorio (UTILITY, quick reply) → el paciente toca → se abre la ventana de 24 h → mensajes libres + cobro CoDi.

## Coexistencia

- **[V]** Requiere número en WhatsApp Business App actualizada, admin del Business Portfolio, que no sea ya Cloud API dedicado (error 2655122), sin línea de crédito de proveedor anterior, sin Business AI ni eventos/etiquetas automáticos. ([troubleshooting](https://docs.kapso.ai/docs/how-to/whatsapp/coexistence-troubleshooting.md))
- **[V]** "Less stable than a dedicated Cloud API connection": desconexiones, fallas de sync, primeros mensajes entrantes con retraso, sin llamadas.
- **[V]** Compartir historial se decide al emparejar y no se puede cambiar. ([connect](https://docs.kapso.ai/docs/how-to/whatsapp/connect-whatsapp.md))

## Webhooks entrantes

- **[V]** Se configuran por número vía API (URL, secret, eventos). ([overview](https://docs.kapso.ai/docs/platform/webhooks/overview.md))
- **[V]** Eventos: `whatsapp.message.received|sent|delivered|read|failed|not_sent`, `whatsapp.conversation.created|ended|inactive`, `whatsapp.contact.identity_changed|marketing_preference_changed`, `whatsapp.thread.ownership_changed|standby`. ([event-types](https://docs.kapso.ai/docs/platform/webhooks/event-types.md))
- **[V]** Headers: `X-Webhook-Event`, `X-Webhook-Signature`, `X-Idempotency-Key`, `X-Webhook-Payload-Version`, `X-Webhook-Batch`.
- **[V]** Firma: HMAC-SHA256 hex del **raw body** con el secret; comparar con `timingSafeEqual` tras igualar longitudes. ([security](https://docs.kapso.ai/docs/platform/webhooks/security.md))
- **[V]** Reintentos a ~10 s y ~40 s (3 intentos). Pausa con ≥40 entregas, ≥10 fallas y ≥85 % error en 15 min. ([advanced](https://docs.kapso.ai/docs/platform/webhooks/advanced.md))
- **[V]** Con buffering llega `{type, batch:true, data:[...], batch_info}` siempre.
- **[V]** Payloads ([message-events](https://docs.kapso.ai/docs/platform/webhooks/message-events.md)):
  - texto: `message.type="text"`, `message.text.body`
  - botón: `message.interactive.type="button_reply"`, `button_reply:{id,title}`
  - imagen: `message.image:{id,caption}`, `message.kapso.media_url`
  - flow: `interactive.type="nfm_reply"`, `nfm_reply.response_json` (string), `kapso.flow_response` (parseado), `kapso.flow_token`
  - siempre: `conversation{id,contact_name,phone_number}`, `is_new_conversation`, `phone_number_id`
- **[V]** Puede llegar `business_scoped_user_id` en lugar de `phone_number`/`from`.
- **[—]** `list_reply` y clic en quick reply de plantilla. **[I]** Formato Meta: `interactive.list_reply{id,title}` y `type:"button"` con `button.payload`. Confirmar registrando el primer webhook real.

## Envío

- **[V]** SDK: `new WhatsAppClient({ baseUrl: 'https://app.kapso.ai/api/meta/', kapsoApiKey })`; `messages.sendText`, `sendImage`, `sendTemplate`, `sendInteractiveFlow`. ([sdk](https://docs.kapso.ai/docs/whatsapp/typescript-sdk/introduction.md))
- **[V]** REST: `POST https://api.kapso.ai/meta/whatsapp/v24.0/{phone_number_id}/messages`, header `X-API-Key`, body formato Meta. ([buttons](https://docs.kapso.ai/docs/whatsapp/send-messages/buttons.md))

## Plantillas

- **[V]** Dashboard, REST (`POST .../{business_account_id}/message_templates`) o `client.templates.create`. ([lifecycle](https://docs.kapso.ai/docs/whatsapp/templates/lifecycle.md))
- **[V]** Revisión de Meta hasta 24 h (más en cuentas nuevas). Estados PENDING, APPROVED, REJECTED, DISABLED.
- **[V]** Admiten `QUICK_REPLY`; ejemplo en UTILITY. ([buttons](https://docs.kapso.ai/docs/whatsapp/templates/buttons.md))
- **[I]** Recordatorio de cita y cobro pendiente = UTILITY si no hay promoción.
- **[V]** El mensaje del usuario abre o renueva la ventana de 24 h. **[I]** Enviar la plantilla no la abre (regla de Meta). ([blog](https://kapso.com/blog/whatsapp-24-hour-rule-service-window))

## Cierre automático de 24 h

- **[V]** Solo dispara `whatsapp.conversation.ended` por inactividad; estado editable con `PATCH /platform/v1/whatsapp/conversations/{id}`. **[I]** No afecta la ventana de Meta.

## WhatsApp Flows

- **[V]** Se editan y publican en WhatsApp → Flows; se envían con `sendInteractiveFlow` (`flowId`, `flowCta` 1-20 caracteres, `flowAction` `navigate|data_exchange`). Fuera de ventana: plantilla con botón FLOW. ([sending-flows](https://docs.kapso.ai/docs/whatsapp/flows/sending-flows.md))
- **[V]** Flows dinámicos usan una Kapso Function como data endpoint (15 s timeout, 100 req/min). ([data-endpoint](https://docs.kapso.ai/docs/whatsapp/flows/data-endpoint.md))
- **[I]** "¿Usas CoDi?" cabe en un flow estático.

## Contactos e historial

- **[V]** `GET .../{phone_number_id}/contacts` (filtros `wa_id`, `customer_id`, `limit`) con `profile_name`, `display_name`. Sin búsqueda por nombre: el match nombre → teléfono se hace en el servidor. ([contacts](https://docs.kapso.ai/api/meta/whatsapp/contacts/list-contacts.md))
- **[V]** `conversations.list({phoneNumber})`, `messages.listByConversation`, `messages.query({direction, since})`.

## Plan Free

- **[V]** 2,000 mensajes/mes (entrantes + salientes), 1 número, 1 GB media, sandbox. Meta cobra aparte. ([pricing](https://docs.kapso.ai/docs/whatsapp/pricing-faq.md))
