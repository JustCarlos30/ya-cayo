# Google: Calendar por API REST

Contrato de [`@yacayo/adapter-google`](../../packages/adapters/google/README.md). El cifrado del refresh token está en [`@yacayo/adapter-cipher`](../../packages/adapters/cipher/README.md). Decisiones: 0015 (OAuth) y [0018](../asistente/0018-conexiones-mcp.md) (lista fija de herramientas; desde dic 2026 va por REST, sin servidor MCP).

## Qué usamos

| Endpoint | Para qué | Quién |
| --- | --- | --- |
| `accounts.google.com/o/oauth2/v2/auth` | Pantalla de consentimiento; `access_type=offline`, `prompt=consent`, PKCE `S256` | Navegador de la operadora |
| `oauth2.googleapis.com/token` | Cambiar el código por tokens; refrescar el access token | API (cambio) y worker (refresco) |
| `oauth2.googleapis.com/revoke` | `Desconectar calendario`, o revocar si vuelven scopes de más | API y worker |
| `calendar/v3/users/me/calendarList/primary` | Cuenta conectada (`id`) | API |
| `calendar/v3/calendars/primary/events` | `GET` para `list_events` (skill `calendario`, un día, máx. 50) y `search_events` (skill `calendario_buscar`, `q`, desde 30 días atrás, máx. 10); `POST ?sendUpdates=none` para `create_event` (solo pasos `Evento` aprobados, sin invitados). Nada más. Horas sin desfase se toman como CDMX (`-06:00`). | Worker |

Scopes: `https://www.googleapis.com/auth/calendar.events` y `https://www.googleapis.com/auth/calendar.calendarlist.readonly`. Todas las llamadas usan `redirect: "error"`, un timeout de 10 s y un tope de 256 KB por respuesta. Ninguna llamada va a AWS.

## Configurar un despliegue

1. **Google Cloud Console → APIs y servicios:** habilita solo *Google Calendar API* (`calendar-json.googleapis.com`). Crea un cliente OAuth de tipo *Aplicación web* con el URI de redireccionamiento `https://<dominio de foundation>/oauth/callback` (en test: `https://d2z7gxc6z8mv0z.cloudfront.net/oauth/callback`). Ya no hace falta el servidor MCP ni la casilla «AI-powered agent».
2. **Pantalla de consentimiento:** agrega los scopes `calendar.events` y `calendar.calendarlist.readonly`. En modo *Testing* solo entran los usuarios de prueba y **los refresh tokens vencen a los 7 días**. Para producción, solicita la verificación de Google (es un scope sensible).
3. **Llaves:** corre `pnpm oauth:keys` en tu máquina; no guardes la salida en el repo.
4. **Foundation:** `terraform apply` crea los contenedores `api-oauth-client-secret`, `worker-oauth-client-secret` y `worker-oauth-token-key`. Carga los valores fuera de Terraform:
   - el client secret, en los dos contenedores `*-oauth-client-secret`;
   - la llave privada (`OAUTH_TOKEN_PRIVATE_KEY`), en `worker-oauth-token-key`.
5. **Runtime:** declara `oauth = { client_id = "…apps.googleusercontent.com", token_public_key = "<OAUTH_TOKEN_PUBLIC_KEY>" }` e incrementa `secrets_revision`. La API recibe el client secret y la llave pública. El worker recibe además la privada.
6. **WhatsApp:** escribe `Entrar` y abre el enlace. Luego escribe `Conectar calendario` y abre ese enlace **en el mismo navegador**.

## Local / preview

```bash
pnpm oauth:keys >> .env      # agrega OAUTH_TOKEN_PUBLIC_KEY y OAUTH_TOKEN_PRIVATE_KEY
OAUTH_GOOGLE_CLIENT_ID=…apps.googleusercontent.com
OAUTH_GOOGLE_CLIENT_SECRET=…
```

En [compose](../../compose.yaml), la API solo recibe la llave pública. El cliente OAuth de pruebas debe tener `http://localhost:<puerto>/oauth/callback` como redirect.

## Qué guardamos

Ver `oauth_requests` y `oauth_connections`. Nunca se guardan el access token, el código de autorización, el client secret ni el refresh token en claro.
