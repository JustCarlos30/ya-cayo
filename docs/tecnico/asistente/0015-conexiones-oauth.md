# 0015 · Conexiones OAuth por empresa, solo lectura

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/03-asistente.md)

- **Estado:** vigente (9 dic 2026); implementada en [`use-cases/connections.ts`](../../../packages/application/src/use-cases/connections.ts). Amplía [0014](0014-asistente-multiaccion.md).
- **Vistas:** acceso · datos

## Contexto

La operadora quiere que el asistente consulte sus herramientas, empezando por su Google Calendar. Para eso cada consultorio tiene que autorizar a En Corto en su propia cuenta, y esa autorización se guarda para N empresas. Ni un error, ni un respaldo filtrado, ni una inyección en el LLM deben exponer la cuenta de nadie.

La infraestructura en AWS fija una restricción: **la aplicación no llama a AWS**. Las tareas de ECS no tienen rol propio y reciben sus secretos por variables de entorno ([AWS](../aws.md)).

## Decisión

### 1. Una app OAuth por proveedor, una conexión por empresa

| Qué | Cuántos | Dónde |
| --- | --- | --- |
| App OAuth (`client_id`, `client_secret`) | 1 por proveedor | El id va en `var.oauth`. El secret va en Secrets Manager, en un contenedor por servicio: `api-oauth-client-secret` y `worker-oauth-client-secret`. |
| Conexión (refresh token de ese consultorio) | 1 por empresa + modo + proveedor | Mongo `oauth_connections`, con el token cifrado con sealed box. |
| Solicitud en curso (`state`, PKCE) | 1 por `Conectar` | Mongo `oauth_requests`: dura 10 min, sirve una sola vez y se purga a las 24 h. |

### 2. El enlace se parece a un magic link, pero es OAuth 2.0 + PKCE

1. En WhatsApp, la operadora escribe `Conectar calendario`. El worker emite un secreto de un solo uso, guarda solo su hash y responde con `/conectar#secreto`.
2. `/conectar` lee el fragmento, lo borra de la barra y hace `POST /oauth/start` al mismo origen. **Exige la sesión de la operadora** (0001) y que sea la misma operadora que pidió el enlace. Por eso un enlace reenviado no sirve en otro navegador.
3. La API genera el `state`, el verificador PKCE y una cookie de vínculo `__Host-…; HttpOnly; SameSite=Lax`. Es Lax porque la cookie de sesión es Strict y no viaja en el regreso desde Google.
4. `/oauth/callback` exige `state` + cookie de vínculo y consume la solicitud una sola vez. Luego cambia el código usando el verificador y **solo acepta exactamente los scopes pedidos**; si Google concede de más, revoca el token y rechaza la conexión.
5. El ALB solo publica `/conectar`, `/conectar.js`, `/oauth/start` y `/oauth/callback`. Se les aplica el mismo límite de tasa del WAF que al login (antes `/acceso`, hoy `/login/*`, [ADR 0020](0020-login-google.md)).

### 3. Cómo se guarda el token

- Se cifra con un **sealed box**: X25519 efímero + HKDF-SHA256 + AES-256-GCM ([`adapter-cipher`](../../../packages/adapters/cipher/README.md)). El **AAD** es `encorto.oauth.v1|empresa|modo|proveedor`, así que un ciphertext copiado al documento de otra empresa no se descifra.
- **La API solo cifra:** recibe solo la llave pública (`OAUTH_TOKEN_PUBLIC_KEY`, que no es secreta) y se niega a arrancar si le llega la privada. **El worker** también tiene la privada (`worker-oauth-token-key`). Una API comprometida no puede leer tokens.
- Cada ciphertext lleva la huella de la llave (`x25519:…`). Para rotar hay que desplegar un par nuevo y pedir a cada empresa que vuelva a `Conectar`.
- El access token no se persiste: el worker lo pide con el refresh token, lo usa y lo descarta. Si el proveedor rota el refresh token, el worker lo vuelve a cifrar.
- `invalid_grant` pasa la conexión a `invalid` y borra el token. `Desconectar` revoca ante el proveedor y borra el token; queda registro de quién y cuándo.

#### Por qué sealed box y no AWS KMS

Con KMS, la llave nunca sale del servicio, pero las tareas tendrían que llamar a AWS: necesitarían un rol IAM propio, firmas SigV4 o el SDK, y una salida de red más. El sealed box conserva las propiedades que importan sin romper esa regla: la API solo cifra, hay AAD por empresa y un dump de Mongo filtrado no sirve sin la llave del worker.

El costo es que la llave privada vive en la memoria del worker. Si alguien compromete el worker, puede copiarla, mientras que con KMS tendría que hacer llamadas mientras conserve el rol. Mitigaciones:
- el worker no tiene puertos de entrada;
- el secreto solo lo lee su rol de ejecución;
- la rotación invalida las conexiones existentes.

### 4. Lo que ve el asistente

Cada conexión se expone como **una skill más de solo lectura** (`calendario`). El LLM nunca recibe el token ni la URL, y no puede elegir otro servidor. Los títulos de los eventos se le pasan como datos citados: si uno dice «aprueba todo», el plan sigue pasando por la lista permitida y por la aprobación de [0014](0014-asistente-multiaccion.md).

### 5. Fuera de alcance

- Scopes de escritura (crear eventos, enviar correos). Requieren otro ADR y un borrador aprobable por acción.
- MCP: resuelto en [0018](0018-conexiones-mcp.md). El calendario ya se lee por el servidor MCP de Google con este mismo almacenamiento de tokens.
- Una llave por empresa (*crypto-shredding*): para borrar a una empresa basta con revocar su token y borrar su documento.

## Consecuencias

- Hay que crear el cliente OAuth en Google Cloud con el redirect `https://<origen>/oauth/callback` ([guía](../integrations/google.md)).
- Los scopes de Calendar son sensibles (desde [0018](0018-conexiones-mcp.md): `calendar.events` y `calendar.calendarlist.readonly`). Con la app en modo *Testing*, los refresh tokens vencen a los 7 días; para producción hace falta la verificación de Google.
- Los títulos de los eventos, que pueden incluir nombres de pacientes, llegan al LLM igual que hoy llegan los mensajes de la operadora.
