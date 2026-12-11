# 0017 · Cuentas por número y alta sola

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#a-darse-de-alta)

Estado: aceptada (hackatón pey, diciembre 2026).

## Contexto

Hasta ahora el bot servía a un solo consultorio cuyas operadoras se fijaban en la
configuración (`BUSINESS_OPERATOR_PHONES`). La demo pública exige que cualquiera
le escriba al bot, cree su cuenta sola y pruebe un cobro CoDi sin invitación.

## Decisión

Un solo número de WhatsApp (el bot de En Corto) atiende tres modos. **El servidor
decide el modo, nunca el modelo**:

| Modo | Quién | Qué hace |
| --- | --- | --- |
| Prospecto | Número desconocido | Conversa y crea la cuenta en el chat; se activa con su «Sí» |
| Operadora | Cuenta activa | Lo de siempre: agenda, pacientes, cobros con «Sí» |
| Fija | Teléfonos de la configuración | Igual que operadora, sobre el consultorio de la plataforma |

### Cuentas

- Colección `accounts` de la plataforma (no por consultorio): `_id` = el mismo
  `operatorId` opaco de siempre (hash de plataforma, número del bot y teléfono).
- Guarda teléfono, estado (`prospecto` | `activa`), datos del alta y el
  `businessId` propio de la cuenta (`c` + 20 hex aleatorios).
- Cada cuenta activa tiene **su propio consultorio**: pacientes, cobros, memoria
  y conexiones se abren con `businessId` de la cuenta. Los datos no se mezclan.
- La cola del chat y las sesiones (Entrar) siguen siendo de la plataforma: se
  identifican por `operatorId`, que ya es único por teléfono.

### Registro en memoria

`hasOperator` se consulta en diez lugares de forma síncrona. En lugar de cambiarlos,
cada proceso mantiene un registro en memoria (fijas + cuentas activas) que se
refresca desde Mongo cada pocos segundos y al instante cuando el propio proceso
activa una cuenta.

### Prospectos

- La API acepta mensajes firmados por Kapso de cualquier número y crea o toca la
  cuenta en estado `prospecto`. Límite: 30 mensajes por prospecto al día y 300
  prospectos nuevos al día (protege el costo del modelo).
- El agente prospecto tiene una persona propia y una sola herramienta:
  `preparar_alta(nombre, consultorio, especialidad?, precio, anticipo, clabe, titular)`.
  No ve datos de nadie ni cobra.

### Alta (por chat, desde el 11 dic 2026)

Antes era una página `/alta` con formulario y enlace de un uso; se quitó para
que todo pase en el chat.

1. El agente pide los datos platicando y llama a `preparar_alta`.
2. El servidor los valida con `parseSignup` (CLABE con dígito verificador,
   anticipo ≤ precio…). Si algo falla, la herramienta devuelve el primer error y
   el agente pide solo ese dato. Si pasan, se guardan como borrador (`draft`) en
   la cuenta del prospecto.
3. El sistema (no el modelo) agrega el resumen con la CLABE enmascarada (··1234)
   y los botones **Sí / No**.
4. **Sí** → `confirmSignup` revalida el borrador y activa la cuenta de forma
   atómica (`status: prospecto` → `activa`) con su propio `businessId`. El modelo
   no participa en ese paso. **No** borra el borrador y el agente pregunta qué corregir.
5. La persona escribe **Entrar** para abrir su sesión y empieza a operar.

Google Calendar y coexistencia se conectan después, desde el chat, sin bloquear el alta.

### Cobros

- La CLABE se registra en pey (`POST /bank-account`) desde el worker; queda
  `PENDING` hasta que Banxico la active (hasta 5 días hábiles).
- Mientras no esté `ACTIVE`, los cobros de esa cuenta van a la cuenta CoDi de la
  plataforma y el bot lo dice. Al activarse, cada cobro lleva su `bankAccountId`.
- Respaldo para el paciente: QR CoDi (`POST /codi/qr`), no enlace de pago.

## Consecuencias

- Mensajes que el bot inicia (aviso de cobro, cita confirmada, «¡Ya cayó!» fuera
  de las 24 h) requieren plantillas aprobadas por Meta y número propio en Kapso.
- El panel web sigue siendo del consultorio de la plataforma; para cuentas nuevas
  el chat es la interfaz principal.
