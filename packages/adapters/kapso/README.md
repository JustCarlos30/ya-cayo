# @yacayo/adapter-kapso

> WhatsApp vía Kapso: envío de un intento, receptor firmado, comandos de operadora y descarga de medios.

**Capa:** adaptador · **Depende de:** `application` · **Vista:** [mensajería](../../../docs/diagramas/mensajeria.svg) · **Contrato:** [Kapso](../../../docs/integraciones/kapso.md) · **Decisiones:** [0004](../../../docs/decisiones/0004-un-intento-sin-reintento.md), [0010](../../../docs/decisiones/0010-kapso-rest.md)

| Archivo | Qué hace |
| --- | --- |
| [`src/template-sender.ts`](src/template-sender.ts) | `createKapsoTemplateSender`: un POST REST a `v24.0/{phone_number_id}/messages`, `redirect: "error"`, timeout 10 s, sin reintentos. Destinatario fijado al construir. |
| [`src/receiver.ts`](src/receiver.ts) | Verifica HMAC sobre los bytes recibidos y lee el payload v2. |
| [`src/operator-decoder.ts`](src/operator-decoder.ts) | Decodifica comandos de operadora y operaciones de cobro. |
| [`src/operator-directory.ts`](src/operator-directory.ts) · [`src/patient-opt-out.ts`](src/patient-opt-out.ts) | Directorio de operadoras y baja de pacientes. |
| [`src/media.ts`](src/media.ts) | Descarga medios solo de hosts permitidos, sin redirecciones, verificando el hash. |

## Resultado de un envío

Solo un 2xx con `messages[0].id` es `accepted` (aceptación del proveedor, no entrega). Un 4xx explícito es `failed`, salvo 408. Red, timeout, redirección, 5xx o éxito malformado → `unknown`. No se registran secretos, teléfonos ni cuerpos de respuesta. Las pruebas reemplazan `fetch` y nunca contactan WhatsApp.
