# @yacayo/adapter-mongo

> Persistencia, índices y colas de todas las colecciones, con ámbito `businessId` + `mode` fijado por el servidor.

**Capa:** adaptador · **Depende de:** `application`, `mongodb` · **Vista:** [datos](../../../docs/diagramas/datos.svg) · **Modelo:** [Datos](../../../docs/sistema/datos.md)

`connectTemplateStore(uri, tenant?)` abre la base del URI y devuelve el store de plantillas y los constructores de los demás stores (`openBusinessAuthStore`, `openOperatorChatStore`, `openReplyStore`, `openPaymentStore`), más `usage()` y `close()`. Sin `tenant` se usan las colecciones del laboratorio.

| Archivo | Colecciones |
| --- | --- |
| [`src/index.ts`](src/index.ts) | `tenant_template_jobs` / `template_jobs` (laboratorio) |
| [`src/business-access.ts`](src/business-access.ts) | `business_auth_requests` |
| [`src/business-exchange-limit.ts`](src/business-exchange-limit.ts) | `business_exchange_limits` |
| [`src/operator-chat.ts`](src/operator-chat.ts) | `operator_chat_commands` |
| [`src/test-replies.ts`](src/test-replies.ts) | `tenant_test_replies` / `test_replies` (laboratorio) |
| [`src/payments.ts`](src/payments.ts) | `payment_charges`, `payment_events`, `payment_patients` |
| [`src/assistant.ts`](src/assistant.ts) | `assistant_plans`, `business_memory` ([ADR 0014](../../../docs/decisiones/0014-asistente-multiaccion.md)) |
| [`src/live-mongo.ts`](src/live-mongo.ts) | En `live` exige TLS verificado y SCRAM |

## Garantías

- Reclamos con un `findOneAndUpdate` atómico; las transiciones terminales no se sobrescriben; escrituras sin reintento.
- Sin vencimiento de reclamo ni reencolado: un trabajo en `processing` tras una caída requiere revisión ([0004](../../../docs/decisiones/0004-un-intento-sin-reintento.md)).
- Fechas BSON `Date` en colecciones de empresa.
- Las suites `*.test.ts` de acceso, cuota y comandos corren contra Mongo real en CybOps (`MONGO_AUTH_TEST_URI`).
