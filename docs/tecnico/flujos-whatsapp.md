# Probar los flujos de WhatsApp

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/02-como-funciona.md)

La operación ocurre en WhatsApp. El navegador únicamente canjea el enlace de
`Entrar`. No hay portal operativo. Primero autentica una operadora autorizada;
los comandos recibidos antes del acceso no se ejecutan retroactivamente.

## Prueba aislada y reproducible

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
pnpm e2e --all
```

E2E crea y elimina su propio stack Docker/Mongo y sus credenciales sintéticas.
Prueba acceso, propuestas por lote, aprobación única, cancelación, firma/replay
PEY, conciliación, aviso, agenda, historial, asistencia, programación y BAJA.
También verifica CAS concurrente, aislamiento de empresas y cadena CEP única en
Mongo real. No usa las credenciales de `.env`, no llama a PEY, Kapso ni OpenAI.
El adaptador preview solo simula transacciones creadas durante ese arranque:
reiniciar el worker requiere comenzar una prueba nueva; no representa dinero.

## Configuración live

Variables en [`.env.example`](../../.env.example), distribución en
[`compose.yaml`](../../compose.yaml) y despliegue en [AWS](aws.md).

- `PAYMENTS_ENABLED=1`, `BUSINESS_ID` y acceso de operadoras configurado.
- `PEY_API_KEY_ID` y `PEY_BANK_ACCOUNT_ID`: IDs ULID de 26 caracteres. La cuenta
  debe estar activa y habilitada para CoDi en PEY. No basta con tener la API key.
- API: `PEY_WEBHOOK_SECRET` de Standard Webhooks. Registrar
  `https://TU_ORIGEN/webhooks/pey` para `codi.pn.payment_received` en esa API key.
- Worker: `PEY_API_KEY`; credenciales Kapso del número y plantilla aprobada
  `KAPSO_TEMPLATE_RECORDATORIO`, sin parámetros, con el idioma configurado.
- Opcional: `LLM_API_KEY` (API key de Anthropic) y `LLM_MODEL` (un modelo de
  Claude, por ejemplo `claude-haiku-5-5`). El modelo se elige explícitamente; no se
  activa con solo la key. Los audios no se descargan ni salen de Kapso: se usa la
  transcripción que Kapso adjunta (`message.kapso.transcript.text`). Texto e
  imágenes de operadores autorizados se envían a Claude únicamente en live.
- Opcional CEP: `PAYMENT_RECEIVER_CLABE`, `PAYMENT_RECEIVER_BANK_CODE`,
  `PAYMENT_RECEIVER_BANK_NAME`, `CEP_BANK_NAMES` (objeto JSON código emisor → nombre
  exacto del banco). Usar datos de la cuenta receptora configurada en PEY.
- `KAPSO_MEDIA_HOSTS`: hosts HTTPS exactos del CDN de medios; default
  `lookaside.fbsbx.com`. No hay descarga desde URLs indicadas en el chat ni
  redirecciones. La descarga verifica el hash que devuelve Kapso.

API y worker deben compartir empresa, modo e IDs PEY. Mantener los secretos de
firma únicamente en API y los de envío únicamente en worker.

## Recorrido manual

Sustituir los datos sintéticos por el paciente de prueba autorizado. Fechas con
zona horaria explícita. El número es mexicano, de 10 dígitos, habilitado en CoDi.

```text
Entrar
Paciente Ana prueba | 5512345678 | si
Cobrar Ana prueba | 500.25 | 2026-12-10T10:00-06:00 | Consulta
Aprobar ID_DEVUELTO
Estado ID_DEVUELTO
Agenda 2026-12-10
Historial Ana prueba
Recordar ID_DEVUELTO | 2026-12-10T09:00-06:00
Asistencia ID_DEVUELTO | asistio
Salir
```

### Flujo del paciente (`PATIENT_FLOW=on`)

Con el flujo activado, `Aprobar ID` no cobra: el paciente recibe la invitación a
apartar y elige anticipo o total, si ya tiene CoDi, push o QR y el celular de
CoDi. El cobro sale cuando termina de elegir. Para probarlo con tu número sin
plantilla aprobada, escríbele primero al bot desde ese número (abre la ventana de
24 h) y usa un paciente con ese teléfono:

```text
Cobrar Ana prueba | 550 | 2026-12-11T17:00-06:00 | Consulta | anticipo 200
Aprobar ID_DEVUELTO
```

Pasos, plantillas para Meta y reglas en el [ADR 0019](asistente/0019-flujo-paciente.md).

`si` registra la declaración de consentimiento de la operadora para cobros y
recordatorios; `no` bloquea ambos. El paciente puede enviar `BAJA` desde su número.
Para homónimos se exige teléfono; nunca se elige el primer contacto por parecido.
Para un familiar pagador, registrar explícitamente el destinatario acordado y
revisar su teléfono en la propuesta; no se infiere el parentesco.

`Cobrar` y `Cita` preparan borradores, máximo quince por mensaje, separados por `;`.
Cada propuesta fija teléfono, monto, concepto y cita; vence en diez minutos.
Solo su operadora puede aprobarla. `Aprobar ID1,ID2` confirma un lote.
Cambiar datos exige nueva propuesta. `Cancelar ID` solo cancela propuestas sin
enviar; no revoca un push bancario ni hace devoluciones.

`Proponer ...`, audio o imagen de una agenda preparan propuestas revisables.
Si faltan datos o zona horaria, se pide el comando completo. El modelo no recibe
herramientas para aprobar, acreditar dinero o modificar consentimiento. Las
capturas de transferencias no prueban pago. Audio admitido para transcripción:
OGG, MP3, M4A, WAV y WebM; imágenes PNG/JPEG. PDF no se interpreta como CEP.

## Conciliación y resultados inciertos

Un cobro solo pasa a `verified` con webhook autenticado de la cuenta/API esperada
**y** consulta activa PEY `PAID`, ID, tipo CoDi, moneda e importe coincidentes.
Una diferencia de monto, incluyendo comisiones/propinas, va a revisión; no se
adivina una política de netos. `Verificar ID` vuelve a programar eventos firmados
en revisión/reintento; nunca crea otro cobro ni acredita con un GET aislado.

Cada aprobación realiza como máximo un POST. Timeout, respuesta incompleta o
caída tras iniciar el envío dejan `unknown` o `sending`; revisar con el proveedor
antes de crear otra propuesta. Si luego llega un evento firmado con correlación
y la consulta activa la confirma, puede recuperarse sin reenviar. Hay veinte
intentos de conciliación, separados por al menos un minuto; luego revisión.

El vencimiento local se comprueba después de diez minutos más un minuto de
margen, consultando `PENDING`. Un evento válido posterior puede acreditar un
pago tardío. Vencido no significa dinero perdido, rechazo bancario ni fraude.

El aviso «¡Ya cayó!» se registra en el mismo cambio atómico que el pago. Un solo
worker reclama cada aviso; verifica operadora vigente. El intento incierto queda
sin reenvío automático. Consultar `Estado ID` es la recuperación visible. Esta
política evita duplicados, pero una caída entre claim y envío puede dejar un aviso
sin entregar. No se promete entrega exactamente una vez del proveedor.

Los recordatorios se reclaman una vez y releen pago/consentimiento inmediatamente
antes de enviar. Un pago concurrente posterior a esa lectura puede cruzarse con
el envío; ningún sistema externo permite retirar un mensaje ya aceptado. Solo
hay un recordatorio programado por cobro en esta versión. `BAJA` bloquea futuros
envíos. Asistencia se registra aparte y nunca modifica el pago.

Agenda cuenta hasta las últimas 100 citas del día escrito en cada propuesta,
mostrando hasta 25; historial resume las últimas 100 y muestra diez. No se
presentan esos contadores como totales históricos ilimitados.

## CEP y límites explícitos

Enviar el XML como documento con pie `CEP ID`. Requiere un pago PEY ya conciliado,
clave de rastreo y banco emisor procedentes de su evento firmado. Se cruza monto,
fecha de pago en México, receptor y bancos con configuración del servidor;
Banxico valida el sello. Se conservan solo huellas del XML/cadena y fecha de
validación; una cadena firmada no puede adjuntarse a dos cobros de la empresa.

No se usa la clave XML como prueba de autenticidad: este perfil no la incluye en
su cadena firmada. CEP es evidencia adicional; su indisponibilidad no revoca un
pago PEY verificado. Ver [perfiles soportados](integrations/cep.md).

Quedan fuera de esta implementación: descargar CEP sorteando CAPTCHA, acreditar
SPEI ajeno a PEY con una captura/XML aislados, alta bancaria vía chat y devoluciones.
Esos casos requieren una fuente bancaria/capacidad adicional; no se simula una
verificación. Las pruebas reales pendientes son un cobro autorizado, webhook/GET
de esa cuenta, plantilla aprobada, voz/imagen del modelo elegido y CEP positivo
compatible. No se desplegó ni se cobró dinero al ejecutar las pruebas del repo.

Los contactos y el registro financiero se conservan en Mongo sin TTL. Comandos
y sesiones mantienen su retención existente. Antes de producción definir y aplicar
la política de conservación/eliminación y respaldos del negocio; el M0 de prueba
no reemplaza una estrategia de recuperación.
