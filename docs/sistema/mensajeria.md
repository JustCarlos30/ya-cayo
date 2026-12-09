# Mensajería

> Qué pasa entre que llega un mensaje firmado de WhatsApp y la respuesta del worker.

![Secuencia de mensajería](../diagramas/mensajeria.svg)

[Vista interactiva](../diagramas/mensajeria.html) · Decisiones: [0003](../decisiones/0003-grant-al-recibir.md), [0004](../decisiones/0004-un-intento-sin-reintento.md), [0010](../decisiones/0010-kapso-rest.md)

## Entrada: `POST /webhooks/kapso`

Cada decodificador verifica por su cuenta el HMAC-SHA256 sobre los bytes recibidos, en tiempo constante; una firma inválida no produce efectos. El orden es:

1. **BAJA** (solo con cobros configurados). Si el paciente escribe `BAJA`, se bloquean envíos futuros a su número: `200 opted_out`.
2. **Comando de operadora.** Texto reciente de un número preautorizado. `Entrar` → `business_auth_requests`; cualquier otro → `operator_chat_commands` con `messageKey` único y el grant vigente al recibir (o `null`). El `200` solo acusa recepción.
3. **Sin receptor de respuestas configurado:** entrega válida → `200 ignored`; firma inválida → `401`.
4. **Respuesta del paciente de prueba.** Se clasifica (`confirmo`, `reprogramar`, `otra`) y se inserta con claves únicas: `200 recorded/duplicate`, o `503` para que Kapso reintente si falla el almacenamiento. No se guarda el texto libre ni se atribuye a la última plantilla.

## Salida: worker

El worker reclama el comando (`queued → processing`), revalida operadora y grant, ejecuta y revalida otra vez antes de responder:

| Resultado del envío | Significado |
| --- | --- |
| `previewed` | Texto local en `preview`, sin red. |
| `accepted` | Kapso aceptó el envío; **no** acredita entrega ni lectura. |
| `failed` | Rechazo: revisar configuración, aprobación e idioma. |
| `unknown` | Resultado incierto: revisar el chat y el proveedor. Sin reenvío automático. |

El destinatario de las plantillas lo fija el worker (`KAPSO_TEST_TO`); la operadora no lo elige. Un trabajo detenido en `processing` tras una caída no se reclama de nuevo.

## Código

| Archivo | Qué hace |
| --- | --- |
| [`apps/api/src/http/routes/kapso-webhook.ts`](../../apps/api/src/http/routes/kapso-webhook.ts) | Despacho del webhook en el orden anterior |
| [`packages/adapters/kapso/src/receiver.ts`](../../packages/adapters/kapso/src/receiver.ts) | Verificación de firma y lectura del payload v2 |
| [`packages/adapters/kapso/src/template-sender.ts`](../../packages/adapters/kapso/src/template-sender.ts) | Envío REST de un intento |
| [`packages/application/src/use-cases/process-next-operator-command.ts`](../../packages/application/src/use-cases/process-next-operator-command.ts) | `processNextOperatorCommand` |
| [`packages/application/src/use-cases/template-outcome.ts`](../../packages/application/src/use-cases/template-outcome.ts) | Ejecución y resultado de plantillas |
| [`packages/application/src/use-cases/record-test-reply.ts`](../../packages/application/src/use-cases/record-test-reply.ts) | `recordTestReply` |
| [`testing/e2e/kapso-replies.mjs`](../../testing/e2e/kapso-replies.mjs) | E2E de respuestas concurrentes |
