# Acceso de la operadora y uso por empresa

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/02-como-funciona.md#b-entrar-iniciar-sesión)

**Decisión de producto: web solo para autenticar; operación por WhatsApp.** El despliegue preautoriza de una a 16 operadoras para una empresa. No hay portal de uso ni de envíos. El paciente responde desde el chat de prueba sin iniciar sesión y sin permisos de operadora. Esta decisión supera las instrucciones anteriores de operar mediante botones o endpoints HTTP de empresa.

## Recorrido de Mariana

```mermaid
flowchart TD
    start["Operadora: Entrar en el WhatsApp del negocio"] --> allowed{"¿Número preautorizado y texto firmado reciente?"}
    allowed -->|No| no["No obtiene acceso de empresa"]
    allowed -->|Sí| link["Recibe enlace de un uso en ese chat"]
    link --> web["Abre /acceso y pulsa Entrar"]
    web --> quota{"¿Canje permitido y enlace vigente?"}
    quota -->|429| wait["Espera Retry-After y pulsa Entrar otra vez"]
    wait --> web
    quota -->|Inválido| start
    quota -->|Sí| back["Vuelve al chat; cookie solo en navegador"]
    back --> help["Ayuda → Uso"]
    help --> reminder["Recordatorio; espera y revisa el chat del paciente"]
    reminder --> confirmation["Confirmación; espera y revisa"]
    confirmation --> patient["Paciente: Confirmo o Reprogramar"]
    patient --> latest["Operadora: Última respuesta → Uso → Salir"]
```

La secuencia importa: escribe un comando por mensaje y espera la respuesta antes del siguiente. `Confirmación` solicita una plantilla; `Confirmo` es una respuesta del paciente. Ninguno acredita dinero ni autoriza un push CoDi.

| Texto de la operadora | Resultado en su chat, con grant vigente |
| --- | --- |
| `Entrar` | Pide un enlace de acceso; todavía no concede permiso para operar. |
| `Ayuda` | Enumera los comandos. |
| `Uso` | Solicitudes de plantillas, aceptadas por Kapso y respuestas únicas de esa empresa y modo. No son lecturas, pagos ni citas confirmadas. |
| `Recordatorio` / `Confirmación` | Prepara el texto en `preview` o solicita un envío al único paciente configurado en `live`. También admite `Pedir recordatorio` / `Pedir confirmación`. |
| `Última respuesta` | Opción y fecha de recepción de la última respuesta del chat de prueba, o aviso de que no hay respuestas. También admite `ultima-respuesta`. |
| `Salir` | Revoca las sesiones activas de esa operadora en la empresa y modo, incluida la web. |

Sin grant vigente, un comando solo responde: **«Para continuar, escribe “Entrar” en este chat. Después de autenticarte, repite tu solicitud.»** No ejecuta ni muestra datos de empresa. Tras el login debes enviar un mensaje nuevo: el comando anterior conserva `grantId: null` y no adquiere permisos retroactivamente. Si vuelve demasiado pronto por la precisión de segundos del timestamp del proveedor, espera un segundo y repite.

## Flujo técnico

```mermaid
sequenceDiagram
    participant K as WhatsApp vía Kapso
    participant A as API
    participant M as Mongo
    participant W as Worker
    participant B as Navegador
    K->>A: POST /webhooks/kapso, texto Entrar firmado reciente
    A->>M: business_auth_requests, operadora preautorizada
    A-->>K: 200, sin enlace en el ACK
    W->>M: Reclamar solicitud y guardar hash de enlace
    W-->>K: Enlace de un uso en live
    B->>A: GET /acceso, clic y POST /auth/exchange
    A->>M: Reservar cuota y canjear enlace atómicamente
    A-->>B: Cookie HttpOnly; identidad, sin métricas ni envíos
    Note over B,K: Volver al chat; nunca copiar cookies
    K->>A: Nuevo texto firmado: Uso o Recordatorio
    A->>M: operator_chat_commands con grant vigente al recibir
    W->>M: Reclamar y revalidar operadora, ámbito y grant
    W->>W: Leer uso o ejecutar plantilla autorizada
    W->>M: Revalidar antes de devolver datos
    W-->>K: Respuesta privada a la operadora
    K->>A: Salir
    W->>M: Revocar sesiones activas de la operadora
```

El enlace dura **10 minutos**, es de un uso y viaja en el fragmento de la URL; abrir el GET o la vista previa de WhatsApp no lo consume. El script retira el fragmento y el canje requiere clic. La sesión dura **8 horas**. La web usa `GET /auth/me` para verificar identidad y `POST /auth/logout` para cerrar sesión; el cierre revoca todas las sesiones activas de la operadora en ese ámbito. No cancela envíos ya hechos ni cubre cobros CoDi.

Los comandos solo se decodifican como **texto** entrante de una operadora preautorizada, con firma válida, canal correcto y timestamp entre cinco minutos de antigüedad y un minuto futuro. El worker reclama comandos recientes, verifica la lista actual de operadoras y el grant al procesar, vuelve a comprobar autorización antes del envío de plantilla y antes de devolver datos. Un botón, una cookie pegada o el texto de un paciente no conceden ese permiso.

## Superficie HTTP

| Contexto | Rutas actuales |
| --- | --- |
| Empresa, tanto `preview` como `live` | `GET /acceso`, `/acceso.js`, `/acceso.css`; `POST /auth/exchange`; `GET /auth/me`; `POST /auth/logout`. Solo autenticación. |
| Técnico | `GET /health` y `POST /webhooks/kapso`; no son operaciones de la operadora. |
| Empresa: rutas ausentes | `/empresa/uso`, `/templates`, `/template-tests`, `/template-tests/:id`, `/test-chat/replies/latest`: **404**, aun con cookie válida o Bearer. |
| Laboratorio `preview` sin empresa | `GET /templates`, `POST /template-tests`, `GET /template-tests/:id` y, con receptor configurado y Bearer local, `GET /test-chat/replies/latest`. No es el flujo de empresa. |

## Panel web

Con cobros activos, la página de acceso muestra **Abrir mi panel**, que lleva a `/panel`, con dos pestañas:

- **Pacientes:** lista y búsqueda, alta o corrección de uno, e **importar lista**: se pega texto (Excel, notas, contactos), se ve una tabla editable con los errores marcados y se guarda todo junto. Si una fila es inválida no se guarda ninguna. El consentimiento se marca por paciente.
- **Agenda:** cobros y citas del día, con estado de pago y asistencia. Solo muestra los últimos 4 dígitos del teléfono.

`/panel/api/pacientes` (GET, POST) y `/panel/api/agenda?day=AAAA-MM-DD` exigen la cookie de la operadora; los POST, además, el mismo origen. La página usa CSP estricta y no inserta HTML dinámico. Validación compartida con WhatsApp en `packages/application/src/use-cases/panel.ts`.

## Probar y conectar

- **Demo sintética CLI:** desde la raíz, `pnpm e2e --all`. Necesita Node ≥20, pnpm 9 y Docker Compose. El runner mantiene **un solo stack** aislado; autentica una operadora sintética, continúa con plantillas y respuestas usando ese mismo chat y cierra sesión al final. En `preview` el worker escribe enlaces y respuestas en archivos privados del contenedor; el runner los consume sin imprimir credenciales. Para iterar solo acceso: `pnpm e2e --flow business-access`.
- **Número real:** inyecta privadamente `TEMPLATE_TEST_MODE=live`, `BUSINESS_ID`, `BUSINESS_OPERATOR_PHONES` (números internacionales separados por comas), `BUSINESS_PUBLIC_ORIGIN` (origen HTTPS propio), `KAPSO_PHONE_NUMBER_ID`, `KAPSO_WEBHOOK_SECRET` y `KAPSO_API_KEY`. Aplica la configuración a API y worker según [`.env.example`](../../.env.example). Usa `API_MONGO_URI` y `WORKER_MONGO_URI` con TLS verificado y credenciales SCRAM de mínimo privilegio; el Mongo de desarrollo no satisface `live`.
- **Volver al chat:** `BUSINESS_CHAT_PHONE` es opcional y designa el **teléfono público internacional del negocio**, no el ID del número en Kapso ni el teléfono de la operadora o del paciente. Si está configurado, tras el canje aparece **Volver al chat de WhatsApp del negocio**. Si no, cierra la página y vuelve a la conversación original. La cookie permanece en el navegador y no viaja en el enlace de vuelta.
- **Kapso:** webhook del número, formato `kapso`, versión `v2`, sin buffering, evento `whatsapp.message.received`, destino `https://TU-ORIGEN/webhooks/kapso`. El proxy sirve `/acceso`, sus recursos y las tres rutas `/auth/*` anteriores en el mismo origen; enruta el webhook y restringe la salud según la operación del entorno. No publiques Mongo ni el worker ni añadas rutas operativas al proxy.
- **Prueba real de un chat sin portal:** sigue [plantillas](prueba-plantillas.md#2-verlas-en-whatsapp-de-verdad). Para solo autenticar y consultar Ayuda/Uso no necesitas paciente ni plantillas aprobadas: «Entrar» abre la conversación de la operadora y el worker responde con texto.

No se da de alta al primer remitente como dueño ni se verifica titularidad bancaria. Para cambiar o retirar un número, actualiza la lista privada y reaplica en API y worker. Consulta [modelos e índices](modelos.md) y [cuotas, proxy e incidentes](../../SECURITY.md#operación-de-acceso).
