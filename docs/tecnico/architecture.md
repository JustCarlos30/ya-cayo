# Arquitectura de En Corto

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/05-arquitectura.md)

**Superficies:** la operación diaria ocurre en WhatsApp. El portal web sirve para alta (`/alta`), vincular Google (`/vincular`), conexiones (`/conectar`) y pacientes y agenda (`/panel`, con **Entrar con Google**, [ADR 0020](asistente/0020-login-google.md)). Ya no hay enlace mágico `/acceso`. Las rutas internas de diagnóstico (`/empresa/uso`, `/templates`, `/template-tests`, `/test-chat/replies/latest`) siguen devolviendo 404 en empresa, incluso con cookie.

Un monorepo TypeScript con pnpm y Turbo, API y worker Node desplegables y MongoDB. La base YC-01 de taller es histórica; la integración actual del consultorio prueba dos plantillas de cita en un solo chat. [Guía ejecutable](prueba-plantillas.md): `Entrar → web → volver al chat → Ayuda → Uso → Recordatorio → Confirmación → Última respuesta → Salir`, esperando cada resultado. «Confirmo» del paciente no acredita un pago.

## Dependencias de código (Clean Architecture)

| Capa | Responsabilidad en la prueba |
| --- | --- |
| [Domain](../../packages/domain/src/index.ts) | Plantillas, modos y estados. No conoce HTTP, Mongo, Kapso ni variables de entorno. |
| [Application](../../packages/application/src/index.ts) | `processNextOperatorCommand` coordina `OperatorChatStore`, `TemplateStore` y `TemplateSender`; revalida el grant antes de efectos y de devolver datos. `enqueueTemplateTest` prepara el trabajo; `recordTestReply` clasifica respuestas con `TestReplyStore`. `processNextTemplate` sirve al laboratorio sin empresa. |
| [Adaptador Mongo](../../packages/adapters/mongo/src/index.ts) | Implementa el almacenamiento, la reclamación atómica del trabajo y su resultado. |
| [Adaptador Kapso](../../packages/adapters/kapso/src/index.ts) | Implementa el envío a un único destinatario. Para esta prueba usa el REST documentado, con un POST sin reintentos automáticos. |
| [API](../../apps/api/src/main.ts) y [worker](../../apps/worker/src/main.ts) | Son los puntos de composición: leen [configuración](../../packages/config/src/index.ts), crean adaptadores e inyectan los puertos. El worker usa la API key de envío de Kapso; la API solo necesita el secreto de firma para recibir. |

**Regla para cada servicio:** las dependencias de código apuntan hacia dentro. `domain` no importa otras capas; `application` usa el dominio y define los puertos que necesita. HTTP, bases de datos y SDK de proveedores quedan fuera de ambas capas. Los adaptadores implementan los puertos y cada `apps/*/src/main.ts` elige qué adaptadores inyectar. Así se puede probar el caso de uso sin arrancar Docker.

### Estructura de cada paquete

Un archivo por responsabilidad (orientativo: menos de 200 líneas) y `index.ts` solo reexporta.

| Paquete | Carpetas |
| --- | --- |
| `domain` | `templates.ts`, `access.ts`, `time.ts`, `payments/` (cargo, evento, dinero, regla de coincidencia). Sin E/S ni `node:`. |
| `application` | `ports/` (una interfaz por puerto), `use-cases/` (un caso de uso por archivo), `operations/` (tipo, `parse`, `help`, `execute` y `handlers/`). Reexporta los tipos de dominio que usan los adapters. |
| `adapters/*` | Un archivo por pieza: cliente HTTP, firma de webhook, mapeo, decodificadores; en Mongo, `documents`, `indexes` y operaciones por agregado bajo `payments/`, `business-access/`, `operator-chat/`, `templates/`. |
| `apps/api` | `http/` (cuerpo, respuestas, bearer) y `http/routes/` (una ruta o grupo por archivo); `main.ts` es el único punto de composición. |
| `apps/worker` | `tasks/` y `payments/` por flujo; `main.ts` es el único punto de composición. |

Las reglas de negocio que aún viven fuera de su capa están en [deuda de arquitectura](deuda-arquitectura.md).

`BusinessAuthStore` gestiona enlace, sesión y grant; `OperatorChatStore` persiste la cola `operator_chat_commands`. El [flujo de acceso](acceso-empresa.md#flujo-técnico) vincula número preautorizado, empresa y operadora. Cada mensaje captura el grant vigente **al recibirlo**: sin grant solo se invita a escribir Entrar y repetir, no se autoriza retroactivamente tras login. [Modelos](modelos.md) detalla índices, TTL y transiciones. La cookie nunca sale del navegador hacia el chat. `BUSINESS_CHAT_PHONE` es el teléfono público internacional opcional del negocio para volver, distinto del `phone_number_id` y del paciente; [acceso](acceso-empresa.md#probar-y-conectar) documenta el fallback manual actual.

## Flujo técnico de plantillas

**Implementado en empresa por chat.** El `200` del webhook solo acusa recepción; el worker responde por WhatsApp. El `202` con ID y la consulta HTTP posterior pertenecen únicamente al laboratorio `preview` sin empresa. Ver [recorrido de prueba](prueba-plantillas.md#recorrido-del-usuario).

```mermaid
flowchart TD
    accTitle: Procesamiento de una prueba de plantilla
    accDescr: Un texto firmado de la operadora se encola con su grant. El worker revalida antes del envío y de responder al chat.
    request["Texto firmado reciente: Recordatorio o Confirmación"] --> queue[("operator_chat_commands: queued con grant al recibir")]
    queue --> ack["API: 200, solo ACK técnico"]
    queue --> worker["Worker: claim → processing"]
    worker --> valid{"¿Operadora actual y grant vigente?"}
    valid -->|No| reject["denied: invita a Entrar y repetir en chat"]
    valid -->|Sí| job[("tenant_template_jobs: queued → processing")]
    job --> recheck{"¿Sigue autorizada antes del efecto?"}
    recheck -->|No| reject
    recheck -->|preview| preview["previewed: texto local"]
    recheck -->|live| kapso["Kapso: un envío al paciente configurado"]
    kapso -->|Acepta con ID| accepted["accepted"]
    kapso -->|Rechaza| failed["failed"]
    kapso -->|Resultado incierto| unknown["unknown"]
    preview --> saved[("Mongo: resultado")]
    accepted --> saved
    failed --> saved
    unknown --> saved
    saved --> auth{"¿Sigue autorizada al devolver datos?"}
    auth -->|Sí| read["Respuesta al chat de operadora; comando done"]
    auth -->|No| reject
```

El destinatario se fija en el worker con `KAPSO_TEST_TO`. `accepted` acredita aceptación por Kapso; la recepción se comprueba en el chat. Si el worker cae después de reclamar el trabajo, puede quedar en `processing`; ni ese caso ni `unknown` disparan un reenvío automático. La autorización se comprueba antes de actuar y antes de devolver datos; una revocación no deshace efectos ya realizados.

En [Compose](../../compose.yaml) solo se publica la API en `127.0.0.1`; Mongo 7 y el worker se comunican por la red interna. Las imágenes de Node ejecutan el código compilado como usuario no root.

## Respuesta del chat de prueba

**Implementado.** [Kapso](../../packages/adapters/kapso/src/receiver.ts) adapta los bytes de entrada al [caso de uso](../../packages/application/src/use-cases/record-test-reply.ts). El E2E `kapso-replies` ensaya el callback con datos sintéticos y persistencia real. Una respuesta no se atribuye a la última plantilla ni confirma por sí sola una cita o un pago.

```mermaid
flowchart TD
    accTitle: Recepción de una respuesta firmada de Kapso
    post["POST /webhooks/kapso"] --> sign{"¿Firma válida sobre los bytes recibidos?"}
    sign -->|No| reject["401"]
    sign -->|Sí| chat{"¿Mensaje entrante del único chat configurado?"}
    chat -->|No aplica| skip["200: ignorado"]
    chat -->|Sí| save["Clasificar e insertar en Mongo con claves únicas"]
    save -->|Nuevo o repetido| ack["200: recorded o duplicate"]
    save -->|Fallo de almacenamiento| retry["503: Kapso puede reintentar"]
    ack --> command["Operadora: nuevo texto Última respuesta"]
    command --> auth{"¿Grant vigente al recibir, procesar y responder?"}
    auth -->|Sí| read["Worker: devuelve opción y fecha al chat de operadora"]
    auth -->|No| denied["Solo Entrar y repetir la solicitud"]
```

En empresa la consulta es por chat: `/empresa/uso`, `/templates`, `/template-tests`, `/template-tests/:id` y `/test-chat/replies/latest` devuelven 404 incluso con cookie o Bearer. Solo el laboratorio `preview` sin empresa expone catálogo y pruebas por HTTP, y consulta de respuestas con Bearer si está configurado el receptor. `Uso` cuenta solicitudes, aceptadas por Kapso y respuestas únicas de la empresa/modo; no pagos. `Salir` y el logout web revocan las sesiones activas de la operadora en ese ámbito; no cubren cobros CoDi.

La demo sintética CLI `pnpm e2e --all` usa un solo stack aislado, autentica primero y continúa con plantillas y respuestas por chat simulado; no llama a proveedores. Para acreditar WhatsApp real sigue la [prueba de un chat sin portal](prueba-plantillas.md#2-verlas-en-whatsapp-de-verdad).

## Siguiente integración

La siguiente integración es asociar la respuesta a una cita autorizada y, con cuenta de pey activa, probar un push de $0.01. `POST /webhooks/pey` sigue pendiente. El pago se verificará mediante la [regla de firma y consulta a pey](integrations/verificacion-pagos.md), independientemente del LLM. Ver [dudas del plan](dudas-hackaton.md), [roadmap](../guia/06-tareas.md) y [flujo Git](git-workflow.md).

**Archify:** [mapa de servicios](../archify/sistema.html) · [mensajería y persistencia](../archify/plantillas.html) · [consulta de datos por empresa](../archify/datos.html).
