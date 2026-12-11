# 0018 · Conexiones por MCP, una por consultorio

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/03-asistente.md)

- **Estado:** vigente (10 dic 2026). Amplía [0015](0015-conexiones-oauth.md) (OAuth y cifrado, sin cambios) y [0017](0017-cuentas-y-alta.md) (cuentas con consultorio propio).
- **Implementación:** [`adapter-mcp`](../../../packages/adapters/mcp/README.md), [`mcp-skills.ts`](../../../packages/application/src/use-cases/mcp-skills.ts) y [`adapter-google/src/mcp.ts`](../../../packages/adapters/google/src/mcp.ts).

## Contexto

Cada consultorio quiere conectar sus propias herramientas (primero Google Calendar, después otras) para que el asistente lea y sincronice su agenda. Los proveedores ya publican servidores MCP remotos: Google tiene uno por producto de Workspace (`calendarmcp.googleapis.com`, `gmailmcp.googleapis.com`, …), con OAuth 2.0 normal.

Hasta ahora el calendario se leía con REST directo y solo el consultorio de la plataforma podía conectarse: las cuentas de 0017 no recibían conexiones.

## Decisión

### 1. Cliente MCP propio en el worker, no el conector de la API de Claude

| | Conector MCP de la API (`mcp_servers`) | Cliente propio (elegido) |
| --- | --- | --- |
| Quién llama al servidor | Anthropic, dentro de la respuesta | El worker |
| Escrituras | Se ejecutan en el loop, sin el «Sí» de la operadora | Nunca en el loop; serán pasos del plan (0014) |
| Token del proveedor | Viaja a Anthropic en cada llamada | Solo sale del worker hacia el proveedor |
| Herramientas que ve el modelo | Las que anuncie el servidor (filtrables) | Solo una lista fija en el código |

El cliente ([`adapter-mcp`](../../../packages/adapters/mcp/README.md)) habla Streamable HTTP sin SDK: `initialize`, `notifications/initialized` y `tools/call`, con timeout de 10 s, sin redirecciones, solo `https` y tope de 256 KB. **No llama a `tools/list`:** lo que el servidor anuncie no cambia lo que el modelo puede hacer.

### 2. Cada proveedor es una lista fija de herramientas

Un proveedor es un `McpServerSpec`: URL del servidor y, por cada herramienta permitida, la skill que ve el modelo, cómo se validan sus argumentos y cómo se recorta la respuesta. Para Google Calendar:

| Skill | Herramienta MCP | Argumentos que arma el código |
| --- | --- | --- |
| `calendario` | `list_events` | Un día (`startTime`/`endTime` sin desfase: Google usa la zona de la cuenta), orden por hora, máx. 50 |
| `calendario_buscar` | `search_events` | Texto de hasta 80 caracteres, máx. 10 |

La respuesta se reduce a id, hora y título (sin descripción, invitados ni enlaces), con títulos de 80 caracteres y un tope total de 4000. Sigue llegando al modelo como dato citado.

### 2b. La única escritura: crear una cita, con aprobación

- El modelo propone `Evento Título | inicio ISO | fin ISO` (máx. 12 h) como paso del plan. Se muestra como «📅 Agendar …» y **no se ejecuta hasta el «Sí»**, igual que un cobro ([0014](0014-asistente-multiaccion.md)). Si el consultorio no tiene un calendario que acepte citas, el paso se descarta.
- La operadora también puede escribir `Evento …` directamente; su mensaje es la aprobación, como con `Paciente`.
- Se llama `create_event` con título, inicio, fin y una descripción fija. **Sin invitados ni Meet**, así que Google no le manda correos a nadie.
- `update_event`, `delete_event` y `respond_to_event` no están en la lista: mover o borrar citas queda para otro cambio.

### 3. Una conexión por consultorio

- Los enlaces de `Conectar` (`oauth_requests`) siguen en el ámbito de la plataforma: la API no sabe de antemano a qué consultorio pertenece un `state`.
- Al regresar del proveedor, la conexión (`oauth_connections`) se guarda en el consultorio de la operadora que pidió el enlace: su cuenta propia (0017) o el de la plataforma si es operadora fija. El AAD del token usa ese `businessId`, así que un ciphertext de un consultorio no se descifra en otro.
- El worker abre las conexiones de cada consultorio por separado: el asistente de una cuenta solo ve sus propios calendarios.

### 4. Lo que no cambia

El OAuth, el PKCE, la cookie de vínculo, el sealed box y la regla de exactamente los scopes pedidos siguen como en [0015](0015-conexiones-oauth.md). **Cambian los scopes:** de `calendar.readonly` a los que documenta el MCP de Calendar, `calendar.events` (leer y crear eventos) y `calendar.calendarlist.readonly` (saber qué cuenta se conectó). No hay conexiones previas que migrar: en producción `oauth` estaba apagado.

### 5. Panel

La pestaña **Conexiones** de `/panel` ([`panel-page.ts`](../../../apps/api/src/panel-page.ts), [`routes/panel.ts`](../../../apps/api/src/http/routes/panel.ts), casos de uso en [`panel-connections.ts`](../../../packages/application/src/use-cases/panel-connections.ts)) muestra cada proveedor con su estado (activa, desconectando…, vencida, desconectada), la cuenta y la fecha, y la memoria del negocio. Como todo `/panel/api`: exige la sesión web, los POST solo del mismo origen, cuerpos de un solo campo (256 B) y la sesión se revalida ya leído el cuerpo, justo antes del efecto. Desde el [ADR 0020](0020-login-google.md) el panel se abre con Google y trabaja sobre el `businessId` + `mode` de la sesión: el de la plataforma para las fijas y el propio para cada cuenta.

- **Conectar sin enlace de WhatsApp.** El enlace de un uso existe para probar en el navegador quién lo pidió por WhatsApp; con sesión web eso ya está probado. `POST /panel/api/conexiones/conectar` emite la solicitud del lado del servidor (el secreto no sale de `connectFromSession`, solo se guarda su hash) y la arranca enseguida con `startConnection`: mismo `state`, PKCE y cookie de vínculo (`oauthBinding`) que `/oauth/start`, y el mismo `/oauth/callback`. Con una conexión activa responde `409`: primero se desconecta, para no dejar un permiso huérfano en Google.
- **Desconectar pasa por el worker.** Solo el worker tiene la llave privada que abre el refresh token ([0015](0015-conexiones-oauth.md)), y sin abrirlo no se puede revocar. `POST /panel/api/conexiones/desconectar` solo marca la conexión activa (`closeRequestedBy`/`closeRequestedAt` en `oauth_connections`, con el UPDATE que el API ya tenía) y responde `202`. En cada vuelta de mantenimiento el worker toma las marcas (`processPanelDisconnects`) y corre el mismo `disconnect` que `Desconectar calendario`: revoca, borra el token y deja quién lo pidió; `close` borra la marca. El panel muestra «Desconectando…» y pregunta cada 3 s hasta que el estado cambia. Se eligió la marca sobre una cola nueva (como `operator_chat_commands`) porque no agrega colección, índice ni permisos y es idempotente: dos clics son una sola desconexión.
- **Memoria.** Lista los hechos activos (hasta 100, los más recientes) y **Olvidar** llama al mismo `forget` de `Olvida ID`: borra el contenido y deja quién y cuándo. El API abre solo `business_memory` (`openBusinessMemory`), no planes ni conversaciones.
- **Permisos de Atlas** ([`users.tf`](../../../infra/aws/atlas/users.tf)): el API gana `FIND`/`UPDATE`/`CREATE_INDEX`/`CREATE_COLLECTION` en `business_memory` (sin `INSERT`: solo el worker agrega hechos aprobados) e `INSERT` en `oauth_requests`. Ningún `REMOVE`. Atlas se aplica a mano ([aws.md](../aws.md)): **aplícalo antes de desplegar**. Si el API arranca sin esos permisos, la memoria se abre como opcional: el log dice `Business memory unavailable` y el panel la marca no disponible, pero el API (acceso, webhooks, cobros) sigue arriba.
- **El token deja de usarse al pedir la desconexión.** Con la marca puesta, `accessToken` ya no entrega token (ni lo refresca), así que el calendario, las búsquedas y `Evento` se comportan como si no hubiera conexión aunque el worker aún no revoque. El worker atiende las marcas al **inicio** de cada vuelta, antes de los mensajes de pacientes y con su propio manejo de errores: ni un paciente que falla la retrasa ni ella detiene el resto.
- **Revocación sin confirmar.** Si Google no confirma la revocación (error, tiempo agotado o un token que no abre), `close` guarda `revokeUnconfirmed` en `oauth_connections` y el panel lo dice con el mismo aviso que WhatsApp: quitar el acceso de En Corto desde la configuración de seguridad de la cuenta de Google. Al volver a conectar la marca desaparece.

## Consecuencias

- **Google Cloud:** además de *Google Calendar API* hay que habilitar `calendarmcp.googleapis.com`, y el cliente OAuth debe tener marcada **«Use this client for an AI-powered agent»**; sin eso, el servidor MCP responde `401` ([guía](../integrations/google.md)).
- Si Google rechaza la consulta (`401`/`403`) con un token recién emitido, el asistente responde que el proveedor la rechazó; la conexión no se borra, porque suele ser configuración del proyecto y no un token revocado.
- **Agregar un proveedor** = su OAuth (si es otro que Google) + un `McpServerSpec` con herramientas de lectura + una palabra en `CONNECTION_PROVIDERS` (`Conectar <palabra>`). Un proveedor de Google reutiliza el mismo cliente OAuth con otros scopes.
- Pendiente: mover o cancelar citas (con aprobación), un segundo proveedor y la pestaña Conexiones para las cuentas propias (hoy el panel es solo del consultorio de la plataforma).
