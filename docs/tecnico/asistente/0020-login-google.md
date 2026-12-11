# 0020 · Entrar con Google, atado al WhatsApp

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#b-entrar-iniciar-sesión)

Estado: aceptada (diciembre 2026). Reemplaza el enlace mágico `/acceso` de
[acceso de la operadora](../acceso-empresa.md).

## Contexto

La web se abría con un enlace mágico: «Entrar» en WhatsApp mandaba
`/acceso#token` de un uso. Un enlace así se reenvía, lo abren las vistas previas
de los chats y queda en notificaciones; el dueño del producto no quiere esa
exposición. Además, el panel (`/panel`) y la conexión de Google Calendar solo
servían a las operadoras fijas (`hasWebOperator`) y siempre sobre el consultorio
de la plataforma: las cuentas propias del [ADR 0017](0017-cuentas-y-alta.md) no
tenían web.

## Decisión

### 1. Login con Google (OpenID Connect)

- Code flow con **PKCE S256 + state + nonce**, scopes `openid email`, sin
  `offline` ni refresh token. Reutiliza el cliente OAuth de Google del
  [ADR 0015](0015-conexiones-oauth.md) (`OAUTH_GOOGLE_CLIENT_ID` + secreto del
  API). Redirect nuevo: `{origin}/login/callback`.
- `POST /login/start` (mismo origen, cuerpo `{}` o `{token}` ≤ 256 B) guarda en
  `web_login_requests` solo **hashes** de state, nonce y de una cookie de
  amarre, y el verificador PKCE, con 10 min de vigencia. La cookie
  `__Host-encorto-login` (HttpOnly, Secure, SameSite=Lax, 10 min) amarra el
  regreso al mismo navegador; el state se canjea **una vez**.
- El regreso valida el `id_token`: `iss` de Google, `aud` = client id (si es
  lista, `azp` también), `exp`, `iat` sin desfase mayor a 5 min, `nonce`, y
  `email_verified === true`. **La identidad es el claim `sub`**, nunca el
  correo. Del correo solo se guarda la versión enmascarada (`a***@gmail.com`)
  para que la operadora reconozca la cuenta.
- **Firma del `id_token`: no se verifica.** El token llega directo del token
  endpoint de Google por TLS, autenticado con el client secret, en el canal
  servidor-servidor; OIDC Core §3.1.3.7 permite usar la validación TLS en vez de
  la firma en ese caso. Evita bajar y cachear JWKS. Si algún día el `id_token`
  llega por el navegador (implicit/hybrid), habrá que verificar la firma.
- No se guarda ningún token de Google para el login: se descartan tras leer los
  claims.

### 2. Vinculación, probada por el WhatsApp

Una identidad Google solo se liga a una operadora si la vinculación la prueba su
WhatsApp:

1. «Vincular Google» (comando o pedido al asistente, como «Conectar
   calendario») → enlace `/vincular#token` de **un uso**, vence en **10 min**;
   solo se guarda su hash. **Solo el último enlace emitido a la operadora
   sirve:** uno anterior, aunque no haya vencido, ya no arranca.
2. La página borra el fragmento y llama a `/login/start {token}`, que consume el
   enlace y amarra la operadora al login.
3. Tras Google, la vinculación queda **pendiente** (10 min) y el panel muestra
   un **código de 4 dígitos** (`/panel#login=revisa-whatsapp&codigo=NNNN`). El
   worker le escribe por WhatsApp «¿Vinculo tu Google a\*\*\*@gmail.com?
   Código: NNNN» con botones **Sí vincular / No**
   (`google_si:<id>` / `google_no:<id>`, distintos del Sí/No de los planes y
   **atados a esa confirmación**). El aviso sale una sola vez
   (`promptClaimedAt`).
4. Solo su **Sí vincular**, con la sesión del chat vigente, la activa. Un enlace
   interceptado nunca basta: el atacante se queda en «pendiente», la operadora
   ve qué correo intentó vincularse y el código no coincide con el de su
   pantalla. El botón de una confirmación ya reemplazada **no activa la nueva**:
   responde que por seguridad no vinculó nada y rechaza la pendiente. Un «Sí
   vincular» escrito (sin id) hace lo mismo si hay más de una confirmación
   enviada y vigente.

Reglas, impuestas por índices únicos parciales (`status: "active"`):
**una identidad Google = una operadora**, y **una operadora = una identidad
activa** (vincular otra revoca la anterior). «Desvincular Google» la revoca.
Una propuesta nueva reemplaza (`superseded`) la pendiente anterior.

### 3. Entrar a la web

`/panel` sin sesión muestra **Entrar con Google**. Si el `sub` está vinculado y
activo y la operadora sigue existiendo (fija o cuenta activa), se abre la sesión
de siempre (`business_auth_requests`, cookie `__Host-yacayo-business`, 8 h,
SameSite=Strict), revocable con **Salir**. La sesión guarda el `sub` que la
abrió (`webIdentity`) y en cada uso se exige que esa identidad siga activa para
la misma operadora: **«Desvincular Google» o vincular otra cuenta cierra las
sesiones web abiertas con la anterior** sin tocar la sesión del chat. Varias
sesiones de la misma operadora pueden abrirse en el mismo minuto (dos
navegadores, «Entrar» y luego Google, Salir y volver): no usan la reserva por
minuto de las solicitudes de enlace. Si abrir la sesión falla tras Google, el
regreso manda a `/panel#login=error` en vez de un 500. Si no, `/panel#login=sin-vincular`
explica que primero escriba «Vincular Google». Los motivos viajan en el
fragmento y el front solo muestra textos de una lista fija (`textContent`).

Límite de tasa en `/login/start` y `/login/callback` con el mismo contador
compartido por par y por minuto que usaba el canje (fail-closed: 503 si Mongo no
responde).

### 4. Sin enlace mágico

«Entrar» en WhatsApp abre la sesión del chat directo y responde la Ayuda, que
termina con «Para la web: *Entrar con Google* en {origin}/panel». Se retiraron
`/acceso`, su página, `POST /auth/exchange`, la emisión de enlaces del worker y
sus rutas en el ALB.

### 5. Panel por consultorio

La sesión se resuelve a un **inquilino** por petición: una cuenta propia usa los
stores de **su** `businessId` (pacientes, agenda, conexiones, memoria); las fijas,
los del consultorio de la plataforma. La solicitud OAuth de Google Calendar se
guarda en la plataforma (el callback no conoce al inquilino) con el `businessId`
de la cuenta, y la conexión queda en el consultorio de la cuenta. El worker
atiende las desconexiones pedidas desde el panel de cada cuenta. Hay prueba
explícita de aislamiento (`apps/api/src/panel-tenants.test.ts`).

## Persistencia

Colecciones de plataforma (`businessId` + `mode`), sin `REMOVE` en Atlas:

| Colección | Qué guarda | Vida |
| --- | --- | --- |
| `web_login_requests` | Hash del enlace de vincular o del state, hash del nonce y del amarre, verificador PKCE, operadora (si viene de un enlace) | 10 min; TTL al día siguiente |
| `web_identities` | `sub`, correo enmascarado, `operatorId`, estado (`pending`, `active`, `rejected`, `revoked`, `superseded`), fechas | Activa sin vencimiento; terminada, TTL a los 30 días |

Permisos: el API lee/escribe ambas; el worker lee y actualiza
`web_identities` (aviso y respuesta) e inserta en `web_login_requests` (enlace de
vincular). Ver `infra/aws/atlas/users.tf`.

## Consecuencias

- **Antes de desplegar:** agregar `{origin}/login/callback` como URI de
  redirección autorizada del cliente OAuth de Google, y aplicar
  `infra/aws/atlas` (permisos nuevos) e `infra/aws/foundation` (rutas del ALB).
- Sin cliente OAuth configurado no hay web para operadoras: el chat sigue
  completo.
- Si faltan los permisos de Atlas de estas colecciones (imágenes desplegadas
  antes de aplicar `infra/aws/atlas`), el API y el worker arrancan igual con
  Entrar con Google apagado («Web login unavailable; Google login off»):
  «Vincular Google» contesta que no está activado y lo demás sigue.
- Los métodos de enlace mágico de `BusinessAuthStore` (`queueLogin`,
  `issueLink`, `exchangeLink`…) quedan sin uso en el puerto y en Mongo; se
  retiran en un cambio aparte para no tocar sus pruebas de contrato.
