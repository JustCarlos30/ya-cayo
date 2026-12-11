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

## Consecuencias

- **Google Cloud:** además de *Google Calendar API* hay que habilitar `calendarmcp.googleapis.com`, y el cliente OAuth debe tener marcada **«Use this client for an AI-powered agent»**; sin eso, el servidor MCP responde `401` ([guía](../integrations/google.md)).
- Si Google rechaza la consulta (`401`/`403`) con un token recién emitido, el asistente responde que el proveedor la rechazó; la conexión no se borra, porque suele ser configuración del proyecto y no un token revocado.
- **Agregar un proveedor** = su OAuth (si es otro que Google) + un `McpServerSpec` con herramientas de lectura + una palabra en `CONNECTION_PROVIDERS` (`Conectar <palabra>`). Un proveedor de Google reutiliza el mismo cliente OAuth con otros scopes.
- Pendiente: mover o cancelar citas (con aprobación) y un segundo proveedor.
