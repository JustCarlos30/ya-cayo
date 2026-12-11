# 0019 · Flujo del paciente por WhatsApp

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#d-el-paciente-paga)

- **Estado:** vigente (10 dic 2026). Se activa con `PATIENT_FLOW=on`; apagado, `Aprobar` sigue mandando el push directo.
- **Implementación:** [`patient-flow.ts`](../../../packages/application/src/use-cases/patient-flow.ts), [`patient-decoder.ts`](../../../packages/adapters/kapso/src/patient-decoder.ts), [`patient-sender.ts`](../../../packages/adapters/kapso/src/patient-sender.ts), [`payments/flow.ts`](../../../packages/adapters/mongo/src/payments/flow.ts) y `createQr` en [`adapter-pey`](../../../packages/adapters/pey/src/client.ts).

## Contexto

Hasta ahora el paciente solo recibía la notificación CoDi en su banco y, si se programaba, un recordatorio sin variables. Si escribía al número, lo atendía el bot de ventas (0017). La landing mostraba un guion completo (apartar, enseñar CoDi, push o QR, comprobante) que el producto no hacía.

## Decisión

### 1. La operadora fija las opciones; el paciente solo elige

`Cobrar Valeria | 550 | 2026-12-11T17:00-06:00 | Consulta | anticipo 200` y `Aprobar ID`. Con el flujo activado, aprobar **no cobra**: el cobro pasa a `offered` y el paciente recibe la invitación. Él elige anticipo o total (los dos montos los puso la operadora), push o QR, y el celular registrado en CoDi. El push o el QR salen hasta que termina de elegir, con el monto elegido, y la conciliación es la de siempre: solo un webhook firmado más la consulta activa a pey acreditan el pago.

### 2. Los pasos (guion de la landing)

| Paso | Bot | Botones |
| --- | --- | --- |
| `offer` | Tu cita en {consultorio} es el {fecha}. Para apartarla, paga {monto} con CoDi. | Pagar ahora · Necesito cambiar |
| `amount` (si hay anticipo) | ¿Cuánto quieres pagar ahora? | Anticipo $X · Total $Y |
| `codi` | ¿Ya tienes CoDi en tu banco? | Sí, ya lo uso · Enséñame a activarlo |
| `learn` | Es una sola vez: abre tu banco, entra a CoDi, registra tu celular. | Ya lo activé |
| `method` | ¿Cómo quieres pagar? | Notificación al cel · Código QR |
| `phone` | ¿Te lo mando al 55 •••• 5678? Debe ser el celular de CoDi. | Sí, ese · Usar otro (escribe 10 dígitos) |
| `waiting` | Te mandé tu cobro CoDi (o la imagen del QR). | — |
| `paid` | ✅ Pago recibido, tu cita quedó apartada + comprobante. | — |
| `remind` (24 h antes) | Te esperamos mañana. ¿Vienes? | Ahí estaré · Necesito cambiar |

Una respuesta que no corresponde al paso repite la pregunta. Cada avance es un CAS sobre el paso actual (`advanceFlow`): dos toques rápidos no cobran dos veces y `startPayment` solo pasa `offered → sending` una vez.

### 3. Reagendar: el calendario propone, la operadora aprueba

«Necesito cambiar» lee el calendario conectado por MCP (0018) y ofrece hasta 3 horarios libres de una hora (uno por día, de 9 a 19, sin domingos). Si el paciente elige uno, la operadora recibe un plan «Mover la cita» con botones Sí/No que **vence en 2 h**; solo con su «Sí» se cambia la fecha, se agenda en su calendario y se le avisa al paciente. Sin calendario, o si el paciente escribe texto, el mensaje se reenvía a la operadora.

### 4. Entrada: antes del bot de ventas

La API verifica la firma de Kapso, que el remitente sea `52` + 10 dígitos y que el mensaje tenga menos de 5 min. Si ese teléfono tiene una cita abierta en algún consultorio (`patientOwner`), el mensaje va a `patient_inbox` (TTL 7 días) y el worker lo atiende con el almacén de ese consultorio. Solo se aceptan los botones `pac_*`; los de la operadora (`plan_si`/`plan_no`) no cuentan. Si el número es de una operadora (por ejemplo, probándose a sí misma), solo se enrutan sus botones `pac_*` y un celular de 10 dígitos: sus comandos siguen llegándole a ella.

`BAJA` ahora retira el permiso en todos los consultorios. La API no escribe cobros: el worker cierra la conversación cuando ve que el paciente ya no tiene permiso, y el recordatorio de asistencia no sale.

### 5. QR CoDi

`POST /codi/qr` con `generateImage`, vigencia de 600 s, `metadata.chargeId` y el monto elegido. La imagen se sube a WhatsApp (`/media`) y se manda por id. El QR no tiene `transactionId` hasta que se paga: el cobro queda `pending` con `codiId` = IDC del QR, y el evento `codi.qr.payment_received` se encuentra por `chargeId` firmado. Solo acredita si `payableType` es `API_CODI_QR`, el `codiQrId` coincide y el monto es exacto.

## Plantillas que hay que aprobar en Meta (vía Kapso)

El primer mensaje y el recordatorio salen fuera de la ventana de 24 h, así que necesitan plantillas de categoría **Utilidad**, idioma `es_MX`:

**`cita_apartar`**, botones de respuesta rápida «Pagar ahora» y «Necesito cambiar»:

> Hola {{1}}, tu cita en {{2}} es el {{3}}. Para apartarla, paga {{4}} con CoDi, el cobro digital del Banco de México.

Ejemplo de variables: `Valeria`, `Consultorio Dra. López`, `jue 11 dic, 17:00`, `un anticipo de $200.00 o el total de $550.00`.

**`cita_recordatorio`**, botones de respuesta rápida «Ahí estaré» y «Necesito cambiar»:

> Hola {{1}}, te esperamos en {{2}} el {{3}}. ¿Vienes?

Antes de prender el flujo: aplicar la capa `infra/aws/atlas`, que da permiso sobre `patient_inbox` (API inserta; worker lee y actualiza). Sin ese permiso el worker no abre la bandeja y pausa solo el flujo de cita; los cobros y el chat siguen.

Configuración: `payments = { patient_flow = true, appointment_template = "cita_apartar", attendance_template = "cita_recordatorio", … }` en `RUNTIME_TFVARS_JSON`. Sin la plantilla `cita_apartar`, la invitación sale como mensaje libre y solo llega si el paciente escribió al número en las últimas 24 h (útil para probar).

## Consecuencias

- El paciente nunca fija montos, destinatario del cobro ajeno a él ni fechas fuera de las ofrecidas; mover una cita siempre lo aprueba la operadora.
- Los mensajes libres (pasos 2 a 6) llegan porque el paciente acaba de responder. El recordatorio necesita su plantilla; sin ella no se manda.
- La subida de imagen a `/media` de Kapso y las plantillas con botones no se han probado contra Kapso real; las pruebas usan dobles. Lo primero al activarlo: un recorrido completo con tu número.
- Un cobro por QR no pasa a `expired` en nuestro lado (no hay transacción que consultar hasta que se paga); en pey el QR deja de aceptar pagos a los 10 min.
- Un cobro `offered` no vence solo: queda abierto hasta que el paciente elige, la operadora lo cancela o el paciente manda BAJA.
- Pendiente: cancelar un `offered` con `Cancelar ID` (hoy solo cancela borradores) y tomar el anticipo por defecto del perfil de la cuenta.
