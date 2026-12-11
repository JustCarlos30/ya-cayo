# 1 · Qué es En Corto

> **En una frase:** En Corto cobra las citas de un consultorio por WhatsApp con CoDi, y avisa «¡Ya cayó!» **solo cuando el banco confirma** que el dinero llegó.

## El problema

Una profesional independiente (nutrióloga, psicóloga, fisioterapeuta…) ya trabaja por WhatsApp: ahí agenda, ahí recuerda citas y ahí cobra. Pero cobrar es un desorden:

- Manda su CLABE a cada paciente, uno por uno.
- El paciente responde «ya te pagué» con una captura de pantalla… que puede ser falsa o de otra transferencia.
- Ella tiene que abrir su banco para revisar quién pagó y quién no.
- Los que no llegan a la cita no pagaron nada: el hueco en la agenda es dinero perdido.

## La solución

En Corto es un asistente que vive en el mismo WhatsApp:

```mermaid
flowchart LR
    accTitle: Lo que hace En Corto en tres pasos
    accDescr: La profesional pide el cobro, el paciente paga desde su banco con CoDi y En Corto avisa solo cuando el banco confirma.
    A["👩‍⚕️ La profesional<br/>«Cóbrale a Valeria su consulta de mañana»"] --> B["📱 El paciente<br/>recibe el cobro CoDi y paga<br/>desde la app de su banco"]
    B --> C["🏦 El banco confirma"]
    C --> D["✅ «¡Ya cayó!»<br/>y la cita queda apartada"]
```

1. **La profesional habla normal** por WhatsApp: «¿quién me debe?», «cóbrales a los de hoy», o manda una foto de su agenda.
2. **El asistente propone**: «Voy a cobrarle $200 de anticipo a Valeria para su cita del jueves 17:00. ¿Apruebo?».
3. **Ella aprueba** con un botón. Nada se cobra ni se envía sin su «Sí».
4. **El paciente recibe un mensaje** con botones: pagar ahora, elegir anticipo o total, recibir el cobro en su celular o un código QR. Si no conoce CoDi, el bot le enseña a activarlo.
5. **El banco confirma** el pago y En Corto le avisa a la profesional: **«¡Ya cayó!»**.

## Qué lo hace diferente

| Lo de siempre | En Corto |
| --- | --- |
| «Ya te pagué» + captura de pantalla | El pago cuenta **solo** si el banco lo confirma. Una captura nunca basta. |
| Pasar la CLABE a mano | Cobro CoDi directo al celular del paciente, o QR. Sin comisiones de terminal. |
| Una app o un panel más que aprender | Todo pasa en WhatsApp, que ya usan los dos. El portal web es solo para configurar. |
| Un bot que decide solo | La IA **propone**, la profesional **aprueba**, el servidor **verifica**. |
| Cada paciente desde cero | El asistente recuerda lo que ella le pide recordar («el anticipo siempre es de $200»). |

## Quién lo usa

```mermaid
flowchart TB
    accTitle: Las tres personas de En Corto
    accDescr: La profesional opera, el paciente paga y el banco confirma. En Corto está en medio.
    P["👩‍⚕️ Profesional<br/>(la operadora)<br/>pide, aprueba, recibe «¡Ya cayó!»"]
    E(("En Corto"))
    C["🧑 Paciente<br/>confirma, paga o reagenda"]
    B["🏦 Banco / CoDi<br/>confirma el dinero"]
    P <-->|WhatsApp| E
    C <-->|WhatsApp| E
    E <-->|pey, la red CoDi| B
```

- **Mariana, la profesional** (persona de demo, ficticia): nutrióloga con 12 citas al día.
- **El paciente**: recibe recordatorios y paga desde su propio banco.
- **El banco** (vía CoDi, la plataforma de cobros digitales del Banco de México): es el único que dice si el dinero llegó.

## Qué hay hoy y qué falta

| | Estado |
| --- | --- |
| Asistente por WhatsApp (texto, voz y fotos) | ✅ Funciona y está desplegado en AWS |
| Cobro CoDi por push o QR con flujo para el paciente | ✅ Programado y probado con simuladores |
| Verificación del pago (firma + consulta al proveedor) | ✅ Programado y probado con simuladores |
| Portal web: alta, acceso, pacientes y agenda | ✅ Funciona |
| Calendario de Google conectado | ✅ Programado; falta la primera conexión real |
| **Primer pago real verificado de punta a punta** | ⏳ Pendiente: requiere la cuenta CoDi productiva |

Siguiente: [cómo funciona, paso a paso →](02-como-funciona.md)
