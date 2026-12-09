# Datos

> Qué guarda Mongo, con qué índices, cuánto tiempo y cómo se aísla cada empresa.

![Flujo de datos](../diagramas/datos.svg)

[Vista interactiva](../diagramas/datos.html) · Decisiones: [0003](../decisiones/0003-grant-al-recibir.md), [0007](../decisiones/0007-pago-verificado.md)

El ámbito es **`businessId` + `mode`** (`preview` o `live`), fijado por el servidor al abrir los adaptadores; nunca lo elige una petición. Dos despliegues pueden compartir Mongo sin compartir trabajos, sesiones, cobros ni contadores.

## Convención

- Entidades mutables: **`status`, `createdAt`, `updatedAt`** (camelCase), fechas BSON `Date`. `updatedAt` solo cambia con una transición efectiva. No hay un segundo campo de ciclo de vida.
- Eventos inmutables: cuándo ocurrió y cuándo se recibió; sin estado editable.
- Métricas derivadas (`Uso`) se calculan sobre los registros; no se guardan contadores que puedan desincronizarse.
- Las reglas viven en código e índices; no hay validadores `$jsonSchema`.

## Colecciones

| Colección | Estados y contenido | Índices y retención |
| --- | --- | --- |
| [`business_auth_requests`](../../packages/adapters/mongo/src/business-access/store.ts) | `queued → processing → issued → active → revoked`. Hashes de enlace y sesión, `grantId`, `authenticatedAt`, vencimientos. | Únicos por `messageKey`, `(operatorId, minute)`, `linkHash`, `sessionHash`, `grantId`; cola por estado. TTL `purgeAt`: solicitudes +24 h, sesiones vencimiento +24 h. |
| [`business_exchange_limits`](../../packages/adapters/mongo/src/business-access/exchange-limit.ts) | Contador por minuto UTC, total y pares seudonimizados. Sin IP, enlace ni token. | Único `(businessId, mode, minute)`; TTL un minuto después de la ventana. |
| [`operator_chat_commands`](../../packages/adapters/mongo/src/operator-chat/store.ts) | `queued → processing → done / denied / unknown`. `command`, `grantId` o `null`, seudónimos de operadora y mensaje. Si había grant, también `operation`: el comando de cobro interpretado (texto de propuesta, teléfono del paciente, pie del medio). | Único `(businessId, mode, messageKey)`; cola; TTL creación +24 h. El TTL limita retención, no concede autorización. |
| [`tenant_template_jobs`](../../packages/adapters/mongo/src/index.ts) | `queued → processing → previewed / accepted / failed / unknown`. | Cola `(businessId, mode, status, createdAt, _id)`. Sin TTL. |
| [`tenant_test_replies`](../../packages/adapters/mongo/src/test-replies.ts) | Solo inserción: `choice`, `sentAt` del proveedor, `receivedAt`. Sin texto libre. | Únicos por `deliveryKey` y `messageKey`; orden por `sentAt ↓`. Sin TTL. |
| [`payment_charges`](../../packages/adapters/mongo/src/payments/charges.ts) | [Estados del cobro](cobros.md#estados). Teléfono, monto en centavos, concepto, cita, aviso y recordatorio. | Únicos parciales `transactionKey` (un pago acredita un cobro) y `evidenceKey` (un CEP por cobro); colas por `nextCheck`, `reminderAt`, `notification`. Sin TTL. |
| [`payment_events`](../../packages/adapters/mongo/src/payments/events.ts) | Webhooks pey firmados: `queued / retry / review / done`, `attempts`, `dueAt`. `_id` derivado de `webhook-id`. | Por `(status, dueAt)` y `transactionId`. Sin TTL. |
| [`payment_patients`](../../packages/adapters/mongo/src/payments/patients.ts) | Alias, teléfono de 10 dígitos, consentimiento y BAJA. | Por `aliasKey`. Sin TTL. |
| [`assistant_plans`](../../packages/adapters/mongo/src/assistant/store.ts) | Plan numerado del asistente: pasos (borradores de cobro, recordatorios, asistencia, memoria propuesta) y `pending`. No guarda el texto del mensaje. | Por operadora y fecha; solo vale el plan vigente más reciente (10 min); cada paso se reclama una vez; TTL vencimiento +24 h. |
| [`business_memory`](../../packages/adapters/mongo/src/assistant/store.ts) | Hechos que la operadora aprobó (`Recuerda`): sujeto, hecho, `approvedBy`, `approvedAt`. Nunca pagos, saldos ni descuentos. Al `Olvida` se borra el contenido y queda quién y cuándo. | Por empresa y modo; máximo 500 activos; sin TTL. |
| [`oauth_requests`](../../packages/adapters/mongo/src/connections/store.ts) | Hash del enlace `Conectar`, operadora, proveedor, `issued → started → done`; al iniciar, hashes de `state` y cookie de vínculo y el verificador PKCE (se borra al completar). | Único `(businessId, mode, stateHash)`; vence a los 10 min; TTL +24 h. |
| [`oauth_connections`](../../packages/adapters/mongo/src/connections/store.ts) | Una por empresa + modo + proveedor: cuenta, scopes, `active / revoked / invalid`, quién conectó, y el refresh token **cifrado con sealed box** (AAD por empresa). Al cerrar se borra el token y queda quién y cuándo. | Por proveedor; sin TTL. ([0015](../decisiones/0015-conexiones-oauth.md)) |

`template_jobs` y `test_replies` (sin prefijo) pertenecen solo al laboratorio sin empresa.

## Límites actuales

- El aislamiento es de la aplicación, no permisos por fila de Mongo. En Atlas, API y worker tienen usuarios y roles distintos por colección ([AWS](../operacion/aws.md)).
- Contactos y registro financiero no tienen TTL. Antes de producción hay que definir conservación, eliminación y respaldos.
- Del CEP solo se guardan huellas (`cdaSha256`) y fecha de validación, nunca el XML.

## Para un modelo nuevo

El PR declara: ámbito, mutabilidad, estados y transiciones, origen de cada fecha, claves de idempotencia, índice por consulta, quién lee y escribe, y cuándo se borra. Lo exige la [plantilla de PR](../../.github/pull_request_template.md).

## Pruebas de seguridad

| Riesgo | Dónde se prueba |
| --- | --- |
| Escalamiento de privilegios | [`apps/api/src/business-access.test.ts`](../../apps/api/src/business-access.test.ts), [`packages/adapters/mongo/src/business-access.test.ts`](../../packages/adapters/mongo/src/business-access.test.ts) |
| Abuso de acceso (cuota) | [`packages/adapters/mongo/src/business-exchange-limit.test.ts`](../../packages/adapters/mongo/src/business-exchange-limit.test.ts) |
| Inyección NoSQL | [`apps/api/src/index.test.ts`](../../apps/api/src/index.test.ts) |
| Grant, revocación, aislamiento | [`packages/adapters/mongo/src/operator-chat.test.ts`](../../packages/adapters/mongo/src/operator-chat.test.ts) |

Estas suites corren contra Mongo real en [CybOps](../../SECURITY.md).
