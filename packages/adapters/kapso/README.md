# @yacayo/adapter-kapso

> WhatsApp vía Kapso: envío de un intento, receptor firmado, comandos de operadora y descarga de medios.

**Capa:** adaptador · **Depende de:** `application` · **Vista:** [mensajería](../../../docs/diagramas/mensajeria.svg) · **Contrato:** [Kapso](../../../docs/integraciones/kapso.md) · **Decisiones:** [0004](../../../docs/decisiones/0004-un-intento-sin-reintento.md), [0010](../../../docs/decisiones/0010-kapso-rest.md)

| Archivo | Qué hace |
| --- | --- |
| [`src/index.ts`](src/index.ts) | `createKapsoTemplateSender`: un POST REST a `v24.0/{phone_number_id}/messages`, `redirect: "error"`, timeout 10 s, sin reintentos. Destinatario fijado al construir. |
| [`src/receiver.ts`](src/receiver.ts) | Verifica HMAC sobre los bytes recibidos y lee el payload v2. |
| [`src/business-access.ts`](src/business-access.ts) | Decodifica comandos de operadora y operaciones de cobro. |
| [`src/media.ts`](src/media.ts) | Descarga medios solo de hosts permitidos, sin redirecciones, verificando el hash. |

## Resultado de un envío

Solo un 2xx con `messages[0].id` es `accepted` (aceptación del proveedor, no entrega). Un 4xx explícito es `failed`, salvo 408. Red, timeout, redirección, 5xx o éxito malformado → `unknown`. No se registran secretos, teléfonos ni cuerpos de respuesta. Las pruebas reemplazan `fetch` y nunca contactan WhatsApp.
