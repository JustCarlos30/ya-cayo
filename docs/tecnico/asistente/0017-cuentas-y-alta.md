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
| Prospecto | Número desconocido | Conversa, toma nombre y consultorio, manda el enlace de alta |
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
  `crear_enlace_alta(nombre, consultorio)`. No ve datos de nadie ni cobra.
- El enlace de alta es de un solo uso, vence en 24 h y solo se guarda su hash.

### Alta

Página `/alta` con el diseño de la landing, un solo formulario:
nombre, consultorio, especialidad, precio de consulta, anticipo, CLABE y titular.
Al enviarlo la cuenta pasa a `activa` con su propio `businessId` y el usuario
vuelve a WhatsApp. Google Calendar y coexistencia se conectan después, desde el
chat, sin bloquear el alta.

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
