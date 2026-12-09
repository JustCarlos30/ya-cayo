# @yacayo/api

> Proceso HTTP: autentica a la operadora y recibe webhooks firmados. Nunca envía mensajes.

**Capa:** composición · **Depende de:** `application`, `config`, `adapter-kapso`, `adapter-mongo`, `adapter-pey`, `adapter-google`, `adapter-cipher` · **Vistas:** [sistema](../../docs/diagramas/sistema.svg), [acceso](../../docs/diagramas/acceso.svg), [mensajería](../../docs/diagramas/mensajeria.svg)

| Ruta | Qué hace |
| --- | --- |
| `GET /acceso`, `/acceso.js`, `/acceso.css` | Página de canje del enlace |
| `POST /auth/exchange` · `GET /auth/me` · `POST /auth/logout` | Sesión de la operadora |
| `POST /webhooks/kapso` | Firma → BAJA → comando de operadora (encola con grant) → respuesta de paciente |
| `POST /webhooks/pey` | Evento CoDi firmado (con `PAYMENTS_ENABLED=1`) |
| `GET /conectar`, `/conectar.js` · `POST /oauth/start` · `GET /oauth/callback` | Conexiones OAuth de solo lectura ([0015](../../docs/decisiones/0015-conexiones-oauth.md)); exigen la sesión de la operadora |
| `GET /health` | Salud |

Las rutas del laboratorio (`/templates`, `/template-tests`, `/test-chat/replies/latest`) solo existen en `preview` sin empresa. Detalle en [Acceso](../../docs/sistema/acceso.md#superficie-http).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| [`src/main.ts`](src/main.ts) | Composición: lee config, abre Mongo, crea receptores |
| [`src/index.ts`](src/index.ts) | Servidor HTTP y registro de rutas |
| [`src/http/routes/`](src/http/routes) | Una ruta o grupo por archivo: acceso, `/auth/*`, webhooks de Kapso y pey, `/health`, laboratorio |
| [`src/business-access.ts`](src/business-access.ts) | Canje, cookie y `/auth/*` |
| [`src/connections.ts`](src/connections.ts) · [`src/connections-page.ts`](src/connections-page.ts) | OAuth del lado API: solo cifra con la llave pública |
| [`src/business-access-page.ts`](src/business-access-page.ts) | HTML/JS/CSS de `/acceso` |

## Scripts

`pnpm --filter @yacayo/api build | typecheck | lint | test | start`. Imagen: [`Dockerfile`](Dockerfile). Secretos: solo de firma (`KAPSO_WEBHOOK_SECRET`, `PEY_WEBHOOK_SECRET`), nunca de envío.
