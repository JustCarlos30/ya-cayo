# 2 · Cómo funciona, paso a paso

Seis recorridos cubren todo el producto. Cada uno tiene sus pasos y un diagrama.

- [A. Darse de alta](#a-darse-de-alta)
- [B. Entrar (iniciar sesión)](#b-entrar-iniciar-sesión)
- [C. Pedir un cobro](#c-pedir-un-cobro)
- [D. El paciente paga](#d-el-paciente-paga)
- [E. «¡Ya cayó!»: cómo se confirma el dinero](#e-ya-cayó-cómo-se-confirma-el-dinero)
- [F. El paciente necesita cambiar la cita](#f-el-paciente-necesita-cambiar-la-cita)

---

## A. Darse de alta

1. La profesional le escribe al número de En Corto por WhatsApp.
2. El bot le explica el producto y le manda **un enlace de un solo uso**.
3. En la página `/alta` llena: su nombre, el consultorio, el precio de la consulta, el anticipo (opcional) y la CLABE donde recibe el dinero.
4. Acepta el aviso de privacidad y vuelve a WhatsApp. Ya puede cobrar.

```mermaid
sequenceDiagram
    accTitle: Alta de una profesional
    accDescr: La profesional escribe al bot, recibe un enlace de un uso, llena su consultorio en la web y vuelve a WhatsApp.
    actor P as Profesional
    participant W as WhatsApp (bot)
    participant S as Página /alta
    P->>W: «Hola»
    W->>P: Qué es En Corto + enlace de un solo uso
    P->>S: Abre el enlace
    S->>P: Formulario (consultorio, precio, anticipo, CLABE)
    P->>S: Guarda
    S->>P: «¡Listo!» + botón «Volver a WhatsApp»
```

> El enlace sirve **una sola vez** y vence. Si alguien lo reenvía, ya no funciona.

---

## B. Entrar (iniciar sesión)

No hay contraseñas ni enlaces mágicos. **Tu número de WhatsApp es tu cuenta** y tu cuenta de Google es la llave de la web.

**En el chat:** escribe **Entrar**. El bot te reconoce por tu número y te contesta con la Ayuda. Con **Salir** cierras la sesión en el chat y en la web.

**En la web (`/panel`):** pulsa **Entrar con Google**. La primera vez hay que vincular tu Google con tu WhatsApp:

1. En WhatsApp escribe **Vincular Google** (o pídeselo al asistente con tus palabras).
2. Te llega un enlace que sirve **una vez** y vence en **10 minutos**. Ábrelo y elige tu cuenta de Google.
3. Tu pantalla muestra un código de 4 dígitos y el bot te pregunta en WhatsApp: «¿Vinculo tu Google a\*\*\*@gmail.com? Código: …». Responde **Sí vincular** solo si el código es el mismo.
4. Desde entonces, **Entrar con Google** en `/panel` abre tu panel directo. **Desvincular Google** la quita y cierra la web que esté abierta con esa cuenta.

```mermaid
sequenceDiagram
    accTitle: Vincular Google y entrar a la web
    accDescr: La profesional pide Vincular Google en WhatsApp, entra con Google desde el enlace de un uso, confirma con Sí vincular en WhatsApp y desde entonces entra al panel con Google.
    actor P as Profesional
    participant W as WhatsApp (bot)
    participant S as En Corto (web)
    participant G as Google
    P->>W: «Vincular Google»
    W->>P: Enlace de un uso (10 min)
    P->>S: Abre el enlace
    S->>G: Elegir cuenta (solo correo)
    G->>S: Identidad verificada
    S->>W: Vinculación pendiente
    W->>P: «¿Vinculo tu Google a***@gmail.com?» Sí / No
    P->>W: «Sí vincular»
    Note over W,S: Ya vinculada
    P->>S: /panel → «Entrar con Google»
    S->>G: Elegir cuenta
    G->>S: Identidad verificada
    S->>P: Panel abierto (su consultorio)
```

> Aunque alguien intercepte el enlace de **Vincular Google**, no le sirve: la vinculación solo se activa con tu **Sí** desde tu WhatsApp, el mensaje te muestra qué cuenta de Google intentó vincularse y su código no coincide con el de tu pantalla. Si pides otro enlace, el anterior deja de servir, y el botón de un mensaje viejo no vincula nada.

Solo los números autorizados del consultorio pueden entrar. Un mensaje enviado **antes** de iniciar sesión no se ejecuta después: el bot pide repetirlo.

Cada profesional ve en el panel **solo su consultorio**: pacientes, agenda, conexiones y memoria. Con la sesión abierta, el **panel web** también tiene la pestaña **Conexiones**:

- **Conectar Google Calendar** lleva directo a Google para autorizar, sin pedir otro enlace por WhatsApp: la sesión ya prueba quién es.
- **Desconectar** pide confirmación y muestra «Desconectando…» hasta que se revoca el permiso en Google y se borra el token.
- **Memoria del negocio:** lo que aprobó que el asistente recuerde, con un botón **Olvidar** por dato.

---

## C. Pedir un cobro

La profesional puede escribir como habla, mandar un audio o una foto de su agenda.

1. **Pide:** «Cóbrale a Valeria su consulta del jueves a las 5, anticipo de 200».
2. **El asistente revisa**: busca a Valeria entre los pacientes, mira la agenda y lo que le pidieron recordar.
3. **Propone un plan** con botones: «Cobrar $550 a Valeria (anticipo $200) · jue 11 dic 17:00 — ¿Aprobar?».
4. **Ella aprueba.** El plan vence a los 10 minutos si no responde.
5. El paciente recibe la invitación para apartar su cita.

```mermaid
sequenceDiagram
    accTitle: De la petición de la profesional a la invitación al paciente
    accDescr: El asistente consulta datos, propone un plan y espera la aprobación antes de enviar nada al paciente.
    actor P as Profesional
    participant A as Asistente (IA)
    participant D as Datos del consultorio
    actor C as Paciente
    P->>A: «Cóbrale a Valeria lo del jueves»
    A->>D: Busca paciente, agenda y memoria
    D-->>A: Valeria · 55••••5678 · acepta cobros
    A->>P: Plan: cobrar $550 (anticipo $200) · [Aprobar] [No]
    P->>A: [Aprobar]
    A->>C: «Tu cita es el jueves 17:00. Para apartarla, paga con CoDi» [Pagar ahora] [Necesito cambiar]
```

> **Regla de oro:** la IA nunca cobra ni manda mensajes a pacientes por su cuenta. Todo pasa por el «Aprobar» de la profesional.

---

## D. El paciente paga

El paciente solo elige entre opciones; nunca escribe montos.

1. Recibe: «Tu cita en *Consultorio Dra. López* es el jueves 17:00. Para apartarla, paga con CoDi». Botones: **Pagar ahora** · **Necesito cambiar**.
2. Si hay anticipo, elige: **Anticipo $200** o **Total $550**.
3. «¿Ya tienes CoDi en tu banco?» → **Sí** o **Enséñame a activarlo** (son unos pasos dentro de su app del banco, una sola vez).
4. Elige cómo pagar: **notificación al celular** o **código QR**.
5. Confirma el celular registrado en CoDi.
6. Paga desde la app de su banco.
7. Recibe «✅ Pago recibido, tu cita quedó apartada».
8. Un día antes: «Te esperamos mañana. ¿Vienes?» → **Ahí estaré** · **Necesito cambiar**.

```mermaid
flowchart TD
    accTitle: Pasos del paciente para apartar su cita
    accDescr: El paciente elige pagar, el monto, si tiene CoDi, el método y el celular; paga en su banco y recibe la confirmación.
    O["Invitación a apartar la cita"] -->|Pagar ahora| M{"¿Hay anticipo?"}
    O -->|Necesito cambiar| R["Reagendar (ver F)"]
    M -->|Sí| M2["Anticipo o total"] --> K
    M -->|No| K{"¿Tiene CoDi?"}
    K -->|Enséñame| L["Mini guía para activarlo"] --> Q
    K -->|Sí| Q["¿Notificación o QR?"]
    Q --> T["Confirma su celular"] --> W["Paga en la app de su banco"]
    W --> V["✅ Pago recibido:<br/>cita apartada"]
```

Si toca dos veces un botón, **no se cobra dos veces**: cada paso solo avanza una vez. Con **BAJA**, el paciente deja de recibir cobros y recordatorios de todos los consultorios.

---

## E. «¡Ya cayó!»: cómo se confirma el dinero

Es lo más importante del producto: **un pago solo cuenta si se comprueba dos veces.**

1. **Aviso firmado:** el proveedor de cobros (pey) avisa «este cobro se pagó». En Corto revisa la firma digital del aviso: si no es auténtico, se descarta.
2. **Pregunta de confirmación:** En Corto le pregunta directamente al proveedor «¿este cobro está PAGADO?» y compara el ID, el monto y el tipo con el cobro original.
3. Solo si **las dos cosas coinciden**, el cobro queda **verificado** y la profesional recibe «¡Ya cayó!».

```mermaid
flowchart TD
    accTitle: Doble verificación de cada pago
    accDescr: Un pago cuenta solo si el aviso firmado y la consulta directa al proveedor coinciden en ID, monto y tipo.
    W["Llega aviso de pago"] --> F{"¿Firma auténtica<br/>y reciente?"}
    F -->|No| X["Se descarta"]
    F -->|Sí| G["En Corto pregunta al proveedor:<br/>¿está PAGADO?"]
    G --> C{"¿PAGADO y coinciden<br/>ID, monto y tipo?"}
    C -->|Sí| OK["✅ Verificado → «¡Ya cayó!»"]
    C -->|Todavía no| P["Sigue pendiente;<br/>se vuelve a revisar"]
    C -->|No coincide| R["A revisión humana"]
    S["📸 Captura de pantalla<br/>«ya te pagué»"] -.->|nunca basta| R
```

**Ni la IA, ni un botón, ni una captura de pantalla pueden marcar un pago como recibido.** Como respaldo, en transferencias entre bancos se puede adjuntar el comprobante oficial de Banxico (CEP).

---

## F. El paciente necesita cambiar la cita

1. El paciente pulsa **Necesito cambiar**.
2. Si la profesional conectó su Google Calendar, En Corto busca huecos libres y le ofrece **hasta 3 horarios**.
3. El paciente elige uno.
4. La profesional recibe «Mover la cita de Valeria al viernes 10:00 — [Sí] [No]» (vence en 2 horas).
5. Con su **Sí**, se mueve la cita, se agenda en su calendario y se le avisa al paciente.

```mermaid
sequenceDiagram
    accTitle: Reagendar con aprobación de la profesional
    accDescr: El calendario propone horarios, el paciente elige y la profesional aprueba antes de mover la cita.
    actor C as Paciente
    participant E as En Corto
    participant G as Google Calendar
    actor P as Profesional
    C->>E: [Necesito cambiar]
    E->>G: ¿Qué horas están libres?
    G-->>E: Vie 10:00 · Lun 12:00 · Mar 16:00
    E->>C: Elige un horario
    C->>E: Vie 10:00
    E->>P: «Mover la cita al viernes 10:00» [Sí] [No]
    P->>E: [Sí]
    E->>G: Crea el evento
    E->>C: «Listo, te esperamos el viernes 10:00»
```

Sin calendario conectado, el mensaje del paciente se le reenvía a la profesional para que ella decida.

---

Siguiente: [cómo piensa el asistente →](03-asistente.md)
