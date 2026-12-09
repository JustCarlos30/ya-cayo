# Acceso de la operadora

> Cómo una operadora preautorizada obtiene permiso para operar por WhatsApp y qué expone la web.

![Secuencia de acceso](../diagramas/acceso.svg)

[Vista interactiva](../diagramas/acceso.html) · [Recorrido completo de Mariana](../diagramas/recorrido.svg) · Decisiones: [0001](../decisiones/0001-whatsapp-opera-web-autentica.md), [0003](../decisiones/0003-grant-al-recibir.md)

Un despliegue preautoriza de 1 a 16 operadoras para una empresa (`BUSINESS_OPERATOR_PHONES`). El paciente responde sin sesión y nunca obtiene permisos de operadora.

## Reglas

- **Entrar.** Solo texto entrante firmado, del número preautorizado, por el canal correcto y con timestamp entre 5 minutos de antigüedad y 1 minuto futuro. Límite: una solicitud por operadora y minuto UTC.
- **Enlace.** Aleatorio, de un uso, **10 minutos**, viaja en el fragmento de la URL (la vista previa de WhatsApp no lo consume). El canje exige clic y responde `429` con `Retry-After` si se excede la cuota, sin consumir el enlace.
- **Sesión.** Cookie `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, de hasta **8 horas**. En Mongo solo hay hashes.
- **Grant al recibir.** Cada comando guarda el grant vigente al llegar. Sin grant, la respuesta es: «Para continuar, escribe “Entrar” en este chat. Después de autenticarte, repite tu solicitud.» Un login posterior no lo autoriza.
- **Revalidación.** El worker comprueba la lista actual de operadoras y el grant antes de cada efecto y antes de devolver datos.
- **Salir** y **Cerrar sesión** en la web revocan todas las sesiones de esa operadora en la empresa y modo. No deshacen envíos ni cobros.

## Comandos de acceso y plantillas

| Texto | Resultado, con grant vigente |
| --- | --- |
| `Entrar` | Pide un enlace; todavía no concede permiso. |
| `Ayuda` | Lista los comandos. |
| `Uso` | Solicitudes de plantillas, aceptadas por Kapso y respuestas únicas de la empresa y modo. No son lecturas, pagos ni citas. |
| `Recordatorio` / `Confirmación` | Texto local en `preview`; un envío al paciente configurado en `live`. |
| `Última respuesta` | Opción y fecha de la última respuesta del paciente de prueba. |
| `Salir` | Revoca las sesiones activas de la operadora. |

Los comandos de pacientes, cobros, agenda y CEP están en [Cobros](cobros.md#comandos).

## Superficie HTTP

| Contexto | Rutas |
| --- | --- |
| Empresa (`preview` y `live`) | `GET /acceso`, `/acceso.js`, `/acceso.css`; `POST /auth/exchange`; `GET /auth/me`; `POST /auth/logout`. Solo autenticación. |
| Técnico | `GET /health`, `POST /webhooks/kapso`, `POST /webhooks/pey` (con `PAYMENTS_ENABLED=1`). |
| Ausentes en empresa | `/empresa/uso`, `/templates`, `/template-tests`, `/template-tests/:id`, `/test-chat/replies/latest` → **404**, incluso con cookie o Bearer. |
| Laboratorio `preview` sin empresa | `GET /templates`, `POST /template-tests`, `GET /template-tests/:id` y, con Bearer local, `GET /test-chat/replies/latest`. |

## Configuración

Variables privadas, aplicadas a API y worker según [`.env.example`](../../.env.example):

- `TEMPLATE_TEST_MODE=live`, `BUSINESS_ID`, `BUSINESS_OPERATOR_PHONES` (internacionales, separados por comas), `BUSINESS_PUBLIC_ORIGIN` (HTTPS propio).
- `KAPSO_PHONE_NUMBER_ID`, `KAPSO_WEBHOOK_SECRET` (solo API) y `KAPSO_API_KEY` (solo worker).
- `API_MONGO_URI` y `WORKER_MONGO_URI` con TLS verificado y SCRAM de mínimo privilegio; el Mongo de Compose no satisface `live`.
- `BUSINESS_CHAT_PHONE` (opcional): teléfono público internacional del negocio para el botón «Volver al chat». No es el `phone_number_id` de Kapso ni el teléfono del paciente. Sin él, la operadora vuelve manualmente al chat.

El proxy sirve `/acceso`, sus recursos y las tres rutas `/auth/*` en el mismo origen y enruta los webhooks. No publiques Mongo ni el worker. No se da de alta al primer remitente como dueño; para cambiar operadoras, actualiza la lista privada y reaplica. Cuotas, proxy e incidentes: [SECURITY](../../SECURITY.md#operación-de-acceso).

## Código

| Archivo | Qué hace |
| --- | --- |
| [`apps/api/src/business-access.ts`](../../apps/api/src/business-access.ts) | Canje, cookie y `/auth/*` |
| [`apps/api/src/business-access-page.ts`](../../apps/api/src/business-access-page.ts) | Página `/acceso` |
| [`apps/worker/src/business-access.ts`](../../apps/worker/src/business-access.ts) | Emisión del enlace |
| [`packages/application/src/ports/business-auth-store.ts`](../../packages/application/src/ports/business-auth-store.ts) | Caso de uso y puerto `BusinessAuthStore` |
| [`packages/adapters/kapso/src/operator-decoder.ts`](../../packages/adapters/kapso/src/operator-decoder.ts) | Decodifica comandos de operadora |
| [`packages/adapters/mongo/src/business-access/store.ts`](../../packages/adapters/mongo/src/business-access/store.ts) | Solicitudes, sesiones y grants |
| [`packages/adapters/mongo/src/business-access/exchange-limit.ts`](../../packages/adapters/mongo/src/business-access/exchange-limit.ts) | Cuota atómica de canje |
| [`testing/e2e/business-access.mjs`](../../testing/e2e/business-access.mjs) | E2E del recorrido |
