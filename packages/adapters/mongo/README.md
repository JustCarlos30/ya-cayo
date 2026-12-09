# @yacayo/adapter-mongo

> Persistencia, índices y colas de todas las colecciones, con ámbito `businessId` + `mode` fijado por el servidor.

**Capa:** adaptador · **Depende de:** `application`, `mongodb` · **Vista:** [datos](../../../docs/diagramas/datos.svg) · **Modelo:** [Datos](../../../docs/sistema/datos.md)

`connectTemplateStore(uri, tenant?)` abre la base del URI y devuelve el store de plantillas y los constructores de los demás stores (`openBusinessAuthStore`, `openOperatorChatStore`, `openReplyStore`, `openPaymentStore`, `openAssistantStore`, `openConnectionStore`), más `usage()` y `close()`. Sin `tenant` se usan las colecciones del laboratorio.

| Archivo | Colecciones |
| --- | --- |
| [`src/connect.ts`](src/connect.ts) · [`src/templates/`](src/templates) | Conexión y `tenant_template_jobs` / `template_jobs` (laboratorio) |
| [`src/business-access/`](src/business-access) | `business_auth_requests` (`store`, `login`, `session`) y `business_exchange_limits` (`exchange-limit`) |
| [`src/operator-chat/`](src/operator-chat) | `operator_chat_commands` |
| [`src/test-replies.ts`](src/test-replies.ts) | `tenant_test_replies` / `test_replies` (laboratorio) |
| [`src/payments/`](src/payments) | `payment_charges` (`charges`, `lifecycle`, `reminders`, `notifications`, `evidence`), `payment_events` (`events`), `payment_patients` (`patients`) |
| [`src/assistant/`](src/assistant) | `assistant_plans`, `business_memory` ([ADR 0014](../../../docs/decisiones/0014-asistente-multiaccion.md)) |
| [`src/connections/`](src/connections) | `oauth_requests`, `oauth_connections` ([ADR 0015](../../../docs/decisiones/0015-conexiones-oauth.md)) |
| [`src/live-mongo.ts`](src/live-mongo.ts) | En `live` exige TLS verificado y SCRAM |

## Garantías

- Reclamos con un `findOneAndUpdate` atómico; las transiciones terminales no se sobrescriben; escrituras sin reintento.
- Sin vencimiento de reclamo ni reencolado: un trabajo en `processing` tras una caída requiere revisión ([0004](../../../docs/decisiones/0004-un-intento-sin-reintento.md)).
- Fechas BSON `Date` en colecciones de empresa.
- Las suites `*.test.ts` de acceso, cuota y comandos corren contra Mongo real en CybOps (`MONGO_AUTH_TEST_URI`).
