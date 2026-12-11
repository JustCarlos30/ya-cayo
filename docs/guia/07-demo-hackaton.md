# 7 · Demo para el hackatón

> **En una frase:** en 3 minutos mostramos a Mariana cobrando una cita por WhatsApp y recibiendo «¡Ya cayó!» solo cuando el banco confirma.

## Guion (3 minutos)

| Tiempo | Qué se ve | Qué se dice |
| --- | --- | --- |
| 0:00–0:20 | Chat de WhatsApp lleno de «ya te pagué» y capturas | «Mariana cobra 12 consultas al día por WhatsApp. Cada cobro es pasar su CLABE y creerle a una captura.» |
| 0:20–0:45 | Mariana escribe *«cóbrales el anticipo a los de mañana»* | «Con En Corto, le habla a su asistente como a una persona.» |
| 0:45–1:10 | El asistente responde con un plan y botones [Aprobar] [No] | «La IA propone; nada sale sin su aprobación.» |
| 1:10–1:50 | Teléfono del paciente: invitación → anticipo → CoDi → notificación → paga en su banco | «El paciente elige entre opciones y paga desde su banco con CoDi. Sin tarjetas ni comisiones de terminal.» |
| 1:50–2:20 | Mariana recibe **«¡Ya cayó!»** | «Solo llega cuando el proveedor firma el aviso **y** confirmamos directamente que está pagado. Una captura nunca cuenta.» |
| 2:20–2:40 | El paciente pulsa «Necesito cambiar»; el calendario propone horarios; Mariana aprueba | «Reagendar también pasa por ella.» |
| 2:40–3:00 | Diagrama de la doble verificación + cierre | «La IA propone, la profesional aprueba, el banco confirma. **En Corto.**» |

## Antes de grabar

- [ ] Cuenta CoDi productiva activa y probada con un cobro pequeño consentido.
- [ ] Plantillas `cita_apartar` y `cita_recordatorio` aprobadas en WhatsApp.
- [ ] Teléfono de «Mariana» autorizado y sesión iniciada (`Entrar`).
- [ ] Teléfono del «paciente» con CoDi activo en su banco y consentimiento registrado.
- [ ] Google Calendar conectado (`Conectar calendario`).
- [ ] Pago **interbancario** si queremos mostrar el comprobante de Banxico (CEP); grabar entre 09:30 y 23:00.
- [ ] Respaldo: un pago real ya verificado, por si falla la red en vivo.
- [ ] Personas y montos de ejemplo marcados como ficticios.

## Ensayo sin dinero

`pnpm e2e --all` recorre el sistema completo con simuladores: no manda mensajes reales ni mueve dinero. Sirve para ensayar, **no** como prueba de un pago real.

## Preguntas que pueden hacer los jueces

**¿Qué pasa si el paciente manda una captura falsa?**
No cuenta. Solo cuenta el aviso firmado del proveedor más nuestra consulta directa. La captura deja el cobro en revisión.

**¿La IA puede cobrar sola?**
No. Solo tiene herramientas de lectura. Cobrar, enviar y agendar son pasos de un plan que la profesional aprueba.

**¿Por qué CoDi?**
Es la plataforma del Banco de México: el dinero llega directo a la cuenta, desde la app del banco del paciente, sin terminal ni tarjeta.

**¿Y si el paciente no tiene CoDi?**
El bot le explica cómo activarlo en su banco; es una sola vez.

**¿Qué datos guardan?**
Lo mínimo: la conversación con el asistente se borra a los 30 minutos. Ver [seguridad y datos](04-seguridad.md#qué-datos-guardamos-y-por-cuánto-tiempo).

**¿Qué está probado en real y qué no?**
El asistente por WhatsApp y el portal están desplegados y en uso. El cobro y la verificación están programados y probados con simuladores; el primer pago real depende de la cuenta CoDi productiva. Ver [tareas](06-tareas.md).

**¿En qué se diferencia de un chatbot?**
Ver [comparación con el mercado](03-asistente.md#cómo-se-compara-con-lo-que-hay-en-el-mercado).

## Glosario

| Palabra | Qué significa |
| --- | --- |
| **CoDi** | Cobro Digital del Banco de México: cobros que el paciente paga desde la app de su banco. |
| **Push CoDi** | El cobro llega como notificación al celular del paciente. |
| **QR CoDi** | Un código que el paciente escanea con su app del banco. |
| **pey** | Proveedor que crea los cobros CoDi y avisa cuando se pagan. |
| **Kapso** | Plataforma que conecta con WhatsApp Business. |
| **CEP** | Comprobante Electrónico de Pago de Banxico, para transferencias entre bancos. |
| **Agente** | IA que puede consultar herramientas y decidir qué hacer, no solo contestar. |
| **Agent loop** | El ciclo pensar → consultar → pensar → responder del agente. |
| **MCP** | Model Context Protocol: estándar abierto para conectar agentes de IA con servicios (aquí, Google Calendar). |
| **Worker** | Proceso de fondo que hace el trabajo de la fila. |
| **Webhook** | Aviso automático que un servicio le manda a otro (por ejemplo, «se pagó»). |
| **Firma digital** | Sello que prueba que un aviso viene de quien dice venir. |
| **Plantilla** | Mensaje pre-aprobado por WhatsApp para escribirle a alguien que no ha escrito en 24 h. |
| **Operadora** | La profesional (o su asistente humana) que maneja el consultorio. |

← [Volver al índice](../README.md)
