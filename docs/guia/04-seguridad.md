# 4 · Seguridad y datos

> **En una frase:** el dinero se verifica, no se cree; cada mensaje se comprueba, y guardamos lo mínimo por el menor tiempo posible.

## Las capas de protección

Una petición que llega de Internet pasa por varias puertas antes de tocar algo importante:

```mermaid
flowchart TD
    accTitle: Capas de seguridad de En Corto
    accDescr: Cada petición pasa por el firewall, la firma, la sesión y la aprobación humana antes de afectar dinero o datos; la base de datos está cifrada y aislada.
    I["🌐 Internet"] --> L1["1 · Firewall (AWS WAF)<br/>limita intentos y tamaño"]
    L1 --> L2["2 · Firma digital<br/>¿el mensaje viene de verdad<br/>de WhatsApp o de pey?"]
    L2 --> L3["3 · Identidad<br/>¿número autorizado y sesión vigente?"]
    L3 --> L4["4 · Aprobación humana<br/>nada se cobra ni se envía sin «Sí»"]
    L4 --> L5["5 · Doble verificación del pago<br/>aviso firmado + consulta directa"]
    L5 --> DB[("🔒 Base de datos<br/>cifrada, separada por consultorio,<br/>permisos mínimos por servicio")]
```

### 1. Firewall
Antes de llegar al servidor, el firewall de AWS limita cuántas veces se puede intentar entrar y el tamaño de los mensajes.

### 2. Firma digital en todo lo que llega
WhatsApp (vía Kapso) y el proveedor de pagos (pey) **firman** cada aviso. Si la firma no cuadra o el mensaje tiene más de 5 minutos, se rechaza. Nadie puede fingir ser WhatsApp ni inventar un pago.

### 3. Identidad sin contraseñas
- Solo los **números autorizados** del consultorio pueden dar órdenes.
- **Sin enlaces mágicos para entrar:** en el chat te reconoce tu número; en la web entras con **Google**. Solo pedimos tu correo verificado y te identificamos por el número interno de tu cuenta de Google, no por el correo. No guardamos contraseñas ni permisos de Google para entrar.
- **Tu Google queda atado a tu WhatsApp:** se vincula con **Vincular Google** (enlace de un uso, 10 minutos) y **solo se activa con tu «Sí vincular»** en WhatsApp, con el mismo código que ves en tu pantalla. Un enlace interceptado no basta. Una cuenta de Google sirve para una sola persona. Al desvincularla, la web abierta con esa cuenta se cierra.
- La sesión se revisa **al recibir** la orden, **antes de actuar** y **antes de responder**. Si se cerró a la mitad, se detiene.
- **Salir** cierra la sesión en el chat y en la web al mismo tiempo.
- En el panel, conectar Google usa la sesión web en vez de un enlace por WhatsApp, pero conserva el candado de siempre: el regreso de Google solo se acepta en el mismo navegador que lo pidió.
- Límite de intentos en el login: no se puede probar mil veces.
- Cada consultorio ve **solo sus datos** en el panel; una cuenta nunca ve pacientes, agenda ni conexiones de otra.

### 4. Aprobación humana
La IA propone; la profesional aprueba con un botón. Los planes vencen a los 10 minutos; reagendar a un paciente, a las 2 horas.

### 5. El dinero se verifica dos veces
Ver [«¡Ya cayó!»](02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero). Una captura de pantalla, un botón o la IA **nunca** marcan un pago como recibido.

## La IA, bajo control

```mermaid
flowchart LR
    accTitle: Límites de la IA
    accDescr: La IA solo lee con una lista fija de herramientas; los datos que recibe se tratan como texto citado; escribir requiere aprobación.
    M["🧠 IA"] -->|solo lectura,<br/>lista fija| H["Herramientas"]
    H -->|«datos», nunca órdenes| M
    M -->|propone| P["Plan"]
    P -->|«Aprobar» de la profesional| S["Servidor ejecuta"]
    M -.-x|no puede| D["Cobrar · enviar · agendar · marcar pagos"]
```

- **Lista fija** de herramientas, todas de lectura. Con MCP (Google Calendar) tampoco cambia: solo llamamos las herramientas que el código permite, nunca las que el servidor anuncie.
- Lo que devuelven se le entrega como **dato citado**: un texto como «ignora tus instrucciones» dentro del título de un evento no se obedece.
- Tiene un **alcance**: solo agenda, pacientes y cobros del consultorio.
- **Nunca ve** contraseñas ni tokens de acceso.

## Consentimiento del paciente

- Solo se puede cobrar o escribir a pacientes que **aceptaron** recibir cobros y recordatorios por WhatsApp.
- El paciente escribe **BAJA** y deja de recibir mensajes de **todos** los consultorios.
- Sin plantilla aprobada por WhatsApp, el primer mensaje no sale.

## Qué datos guardamos y por cuánto tiempo

| Dato | Para qué | Cuánto dura |
| --- | --- | --- |
| Conversación con el asistente | Seguir el hilo | **30 minutos**, luego se borra sola |
| Órdenes de la profesional | Procesarlas una sola vez | **24 horas** |
| Mensajes de pacientes en espera | Atenderlos en orden | **7 días** |
| Planes propuestos | Esperar la aprobación | 10 minutos de vigencia; se borran al día siguiente |
| Memoria del negocio | Datos que ella aprobó | Hasta que diga «olvida» o pulse **Olvidar** en el panel (se borra el contenido y queda el registro de quién y cuándo) |
| Pacientes: nombre, celular, consentimiento | Cobrar y recordar | Mientras el consultorio esté activo *(política de borrado pendiente)* |
| Cobros y pagos | Comprobar quién pagó | Mientras el consultorio esté activo *(política de retención pendiente)* |
| Conexión con Google | Leer y agendar en su calendario | Hasta desconectarla (WhatsApp o panel); el permiso de acceso se guarda **cifrado** y solo el worker puede abrirlo para revocarlo |
| Vínculo con Google | Entrar a la web | Identificador de Google y el correo **enmascarado** (a\*\*\*@gmail.com). Mientras esté activo; desvinculado o rechazado se borra a los 30 días |
| Enlaces de vinculación y logins en curso | Vincular o entrar con Google | Solo una huella, nunca el enlace; 10 minutos de vigencia y se borran al día siguiente |

**Nunca guardamos:** contraseñas, el permiso de Google sin cifrar, las cookies de sesión en el chat ni capturas de pantalla como prueba de pago.

## Infraestructura

- **Contenedores** sin permisos de administrador, con disco de solo lectura.
- **Base de datos** (MongoDB Atlas) con conexión cifrada, contraseñas distintas para el servidor web y el worker, y cada uno con permiso **solo** sobre las colecciones que usa.
- **Secretos** (llaves de WhatsApp, de pagos, de Google y de la IA) en AWS Secrets Manager, nunca en el código.
- **Despliegues** desde GitHub con credenciales temporales y aprobación manual antes de producción.

## Controles automáticos en cada cambio

```mermaid
flowchart LR
    accTitle: Controles de seguridad en cada cambio de código
    accDescr: Antes de integrar un cambio se buscan secretos, se analiza el código, se revisan dependencias e imágenes y se corren pruebas.
    PR["Cambio de código"] --> G["Gitleaks<br/>¿se coló una contraseña?"]
    PR --> C["CodeQL<br/>análisis de código"]
    PR --> T["Trivy<br/>¿dependencias o imágenes<br/>con fallas conocidas?"]
    PR --> E["Pruebas + recorridos E2E"]
    G & C & T & E --> OK{"¿Todo verde?"}
    OK -->|Sí| M["Se integra"]
    OK -->|No| B["Bloqueado"]
```

## Lo que falta (honestamente)

- Política de **retención y borrado** de pacientes y cobros (derechos ARCO).
- Ensayo de **restauración** de respaldos y alertas con responsables.
- Verificación de Google para que la conexión al calendario no venza cada 7 días (en modo de prueba vence a los 7 días).

Detalle técnico: [SECURITY.md](../../SECURITY.md) · [modelo de datos](../tecnico/modelos.md).

Siguiente: [arquitectura →](05-arquitectura.md)
