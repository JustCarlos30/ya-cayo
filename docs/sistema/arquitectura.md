# Arquitectura

> Qué procesos existen, con quién hablan y cómo se reparte el código entre capas.

![Mapa del sistema En Corto](../diagramas/sistema.svg)

[Vista interactiva](../diagramas/sistema.html) · Decisiones: [0001](../decisiones/0001-whatsapp-opera-web-autentica.md), [0002](../decisiones/0002-clean-architecture.md), [0004](../decisiones/0004-un-intento-sin-reintento.md)

## Procesos

| Proceso | Responsabilidad | Detalle |
| --- | --- | --- |
| **API** ([`apps/api`](../../apps/api/README.md)) | Recibe webhooks firmados de Kapso y pey, sirve `/acceso` y `/auth/*`, encola comandos con su grant. Nunca envía mensajes. | [Acceso](acceso.md) · [Mensajería](mensajeria.md) |
| **Worker** ([`apps/worker`](../../apps/worker/README.md)) | Reclama comandos y trabajos de Mongo, revalida el grant, envía por Kapso, crea y concilia cobros con pey, valida CEP y pide propuestas al LLM. | [Cobros](cobros.md) |
| **MongoDB** | Estado, colas e idempotencia. Único canal entre API y worker. | [Datos](datos.md) |
| **Landing** ([`apps/landing`](../../apps/landing/README.md)) | Sitio estático de producto; no toca el backend. | — |

En [Compose](../../compose.yaml) solo se publica la API en `127.0.0.1`; Mongo y el worker van por la red interna, como usuario no root. En AWS la API y el worker son servicios de ECS Fargate; solo la API queda detrás del ALB con HTTPS ([AWS](../operacion/aws.md)).

## Capas

![Dependencias entre paquetes](../diagramas/paquetes.svg)

[Vista interactiva](../diagramas/paquetes.html)

| Capa | Paquetes | Regla |
| --- | --- | --- |
| Dominio | [`domain`](../../packages/domain/README.md) | Plantillas, modos y estados. Sin E/S. |
| Aplicación | [`application`](../../packages/application/README.md) | Casos de uso y puertos (`OperatorChatStore`, `TemplateSender`, `PaymentGateway`, …). Solo depende de `domain`. |
| Adaptadores | [`kapso`](../../packages/adapters/kapso/README.md), [`pey`](../../packages/adapters/pey/README.md), [`cep`](../../packages/adapters/cep/README.md), [`llm`](../../packages/adapters/llm/README.md), [`mongo`](../../packages/adapters/mongo/README.md) | Implementan puertos. No se importan entre sí. |
| Configuración | [`config`](../../packages/config/README.md) | Lee y valida el entorno. |
| Composición | `apps/api/src/main.ts`, `apps/worker/src/main.ts` | Únicos lugares que eligen adaptadores. |

Un caso de uso nuevo debe poder probarse con puertos falsos, sin red ni base de datos. Al revisar un PR, comprueba la dirección de los imports contra el [mapa de paquetes](../diagramas/paquetes.svg).

### Estructura de cada paquete

Un archivo por responsabilidad (orientativo: menos de 200 líneas) y `index.ts` solo reexporta.

| Paquete | Carpetas |
| --- | --- |
| `domain` | `templates.ts`, `access.ts`, `time.ts`, `payments/` (cargo, evento, dinero, regla de coincidencia). Sin E/S ni `node:`. |
| `application` | `ports/` (una interfaz por puerto), `use-cases/` (un caso de uso por archivo), `operations/` (tipo, `parse`, `help`, `execute` y `handlers/`). Reexporta los tipos de dominio que usan los adapters. |
| `adapters/*` | Un archivo por pieza: cliente HTTP, firma de webhook, mapeo, decodificadores; en Mongo, `documents`, `indexes` y operaciones por agregado bajo `payments/`, `business-access/`, `operator-chat/`, `templates/`. |
| `apps/api` | `http/` (cuerpo, respuestas, bearer) y `http/routes/` (una ruta o grupo por archivo); `main.ts` es el único punto de composición. |
| `apps/worker` | `tasks/` y `payments/` por flujo; `main.ts` es el único punto de composición. |

Las reglas de negocio que aún viven fuera de su capa están en [deuda de arquitectura](deuda.md).

## Código

| Archivo | Qué hace |
| --- | --- |
| [`apps/api/src/http/routes/`](../../apps/api/src/http/routes) | Rutas HTTP y despacho de webhooks |
| [`apps/api/src/main.ts`](../../apps/api/src/main.ts) | Composición de la API |
| [`apps/worker/src/main.ts`](../../apps/worker/src/main.ts) | Composición y bucle del worker |
| [`packages/application/src/index.ts`](../../packages/application/src/index.ts) | Exporta casos de uso y puertos |
