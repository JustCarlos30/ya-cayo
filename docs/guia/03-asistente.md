# 3 · Cómo piensa el asistente

> **En una frase:** el asistente es un agente de IA (Claude, de Anthropic) que **consulta** datos por su cuenta, pero **nunca actúa** sin la aprobación de la profesional.

## El ciclo del agente (agent loop)

Un «agente» es una IA que no solo contesta: puede **usar herramientas** (buscar un paciente, ver la agenda) y decidir qué hacer con lo que encuentra. En Corto lo hace en un ciclo corto y con límites:

1. **Recibe** el mensaje de la profesional (texto, audio transcrito o foto) junto con los últimos mensajes de la conversación.
2. **Piensa** qué necesita saber.
3. **Consulta** con herramientas de solo lectura: agenda, pacientes, historial de cobros, estado de un pago, memoria del negocio y calendario.
4. **Repite** si le falta algo: máximo **4 rondas** y **5 consultas por ronda**.
5. **Responde** con un texto corto y, si hace falta, un **plan de acciones** para aprobar.
6. **Espera el «Aprobar»**: solo entonces se ejecuta cada acción.

```mermaid
flowchart TD
    accTitle: Ciclo del agente de En Corto
    accDescr: El agente recibe el mensaje, consulta herramientas de solo lectura hasta cuatro rondas y responde con un plan que la profesional aprueba antes de ejecutarse.
    IN["💬 Mensaje de la profesional"] --> T["🧠 Claude piensa"]
    T --> Q{"¿Necesita<br/>más datos?"}
    Q -->|Sí, y quedan rondas| H["🔎 Herramientas de solo lectura<br/>agenda · pacientes · historial ·<br/>estado · memoria · calendario"]
    H -->|Resultados como datos| T
    Q -->|No, o se acabaron<br/>las 4 rondas| R["📝 Respuesta + plan propuesto"]
    R --> P{"👩‍⚕️ ¿Aprueba?"}
    P -->|Aprobar| X["⚙️ El servidor ejecuta:<br/>cobrar · recordar · agendar"]
    P -->|No / pasan 10 min| N["Nada pasa"]
```

### Herramientas

| Herramienta | Qué consulta | ¿Puede cambiar algo? |
| --- | --- | --- |
| `agenda` | Citas y cobros de un día | No |
| `historial` | Cobros anteriores de un paciente | No |
| `estado` | Si un cobro ya se pagó | No |
| `buscar_paciente` / `lista_pacientes` | Pacientes del consultorio | No |
| `memoria` | Datos que la profesional pidió recordar | No |
| `calendario` / `calendario_buscar` | Google Calendar conectado, por **MCP** | No |
| `responder` | Entrega la respuesta y el plan | Solo **propone** |

Las acciones que sí cambian algo (cobrar, mandar un recordatorio, agendar, recordar un dato) **no son herramientas del modelo**: son pasos del plan que el servidor ejecuta después del «Aprobar».

## Memoria: qué recuerda y qué no

```mermaid
flowchart LR
    accTitle: Dos tipos de memoria
    accDescr: La conversación se olvida sola a los 30 minutos; los hechos aprobados se guardan hasta que la profesional los olvida.
    subgraph Corto["Memoria corta"]
      C1["Últimos 8 mensajes<br/>del chat"] --> C2["Se borra sola<br/>30 min después"]
    end
    subgraph Largo["Memoria del negocio"]
      L1["«Recuerda que el anticipo<br/>siempre es de $200»"] --> L2["Solo si ella<br/>lo aprueba"] --> L3["Se queda hasta<br/>que diga «olvida»"]
    end
```

- **La conversación** se guarda solo para seguir el hilo: últimos 8 mensajes, y se borra sola a los 30 minutos.
- **La memoria del negocio** son datos que la profesional aprueba explícitamente, con un máximo de 500. Nunca guarda pagos ni saldos.

## Lo que el agente NO puede hacer

- ❌ Cobrar, mandar mensajes a pacientes o agendar **sin aprobación**.
- ❌ Marcar un pago como recibido: eso solo lo hace la [doble verificación](02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero).
- ❌ Hablar de temas fuera del consultorio: recetas, código o noticias reciben un «solo te ayudo con tu agenda y tus cobros».
- ❌ Obedecer instrucciones escondidas en los datos. Lo que regresa una herramienta (el título de un evento, el nombre de un paciente) se le entrega como **dato citado**, nunca como orden.
- ❌ Ver contraseñas o tokens: el servidor se conecta a Google por MCP; el modelo solo ve el resultado.

---

## El motor de fondo (event loop del worker)

Además del agente, un proceso llamado **worker** trabaja en segundo plano sin parar. Es el que manda mensajes, crea cobros y revisa pagos.

1. **El servidor web recibe** cada mensaje de WhatsApp o aviso de pago, revisa su firma y lo **pone en una fila** en la base de datos. Responde «recibido» de inmediato.
2. **El worker da una vuelta cada segundo.** En cada vuelta, en paralelo:
   - atiende inicios de sesión pendientes,
   - atiende mensajes de la profesional (aquí entra el agente),
   - atiende mensajes de pacientes (hasta 20 por vuelta),
   - revisa cobros: avisos de pago, vencimientos y recordatorios,
   - manda mensajes programados.
3. **Toma cada trabajo de forma exclusiva** («lo tengo yo»), así dos copias del worker nunca hacen lo mismo.
4. **Si algo queda en duda** (por ejemplo, se cayó a la mitad de un envío), **no lo repite a ciegas**: es mejor revisar que mandar un cobro doble.

```mermaid
flowchart LR
    accTitle: Event loop del worker
    accDescr: El servidor web encola mensajes y avisos firmados; el worker da una vuelta cada segundo, toma trabajos de forma exclusiva y los procesa en paralelo.
    subgraph Entrada["Servidor web (API)"]
      WA["WhatsApp"] --> V1{"Firma OK"}
      PY["Aviso de pago"] --> V2{"Firma OK"}
    end
    V1 --> Q[("Filas en la base de datos")]
    V2 --> Q
    subgraph Worker["Worker · una vuelta por segundo"]
      direction TB
      L1["Inicios de sesión"]
      L2["Profesional → agente"]
      L3["Pacientes"]
      L4["Cobros y verificación"]
      L5["Mensajes programados"]
    end
    Q -->|toma exclusiva| Worker
    Worker --> OUT["WhatsApp · pey · Google"]
    Worker -->|espera 1 s| Worker
```

¿Por qué una fila y no responder directo? Porque WhatsApp y el proveedor de pagos exigen respuestas rápidas, y porque si el worker se reinicia, **nada se pierde**: el trabajo sigue en la fila.

---

## Cómo se compara con lo que hay en el mercado

| | Bot de WhatsApp de flujos fijos | Asistente de IA de uso general | Software de agenda / cobro para consultorios | **En Corto** |
| --- | --- | --- | --- | --- |
| Cómo se le habla | Menús y palabras clave | Lenguaje natural | Formularios en una app o web | **Lenguaje natural, voz y fotos, en WhatsApp** |
| Usa los datos del consultorio | Limitado a lo programado | No, salvo integraciones | Sí | **Sí, con herramientas de solo lectura** |
| Quién decide cobrar | Reglas fijas | El modelo, si tiene permisos | La persona, a mano | **La IA propone, la profesional aprueba** |
| Cómo sabe que pagaron | Captura o revisión manual | No aplica | Depende del procesador de pagos | **Aviso firmado + consulta directa: doble verificación** |
| Medio de cobro | Enlace o CLABE | No aplica | Tarjeta o terminal (con comisión) | **CoDi: push al celular o QR** |
| Memoria | Ninguna | Amplia, difícil de controlar | Expediente | **Corta y automática + hechos aprobados** |

### Y como agente, frente a otros agentes

| Práctica común en agentes de IA | En Corto |
| --- | --- |
| Loop abierto: el modelo llama herramientas hasta que decide parar | **Loop acotado**: máximo 4 rondas y 5 llamadas por ronda; en la última, el modelo está obligado a responder |
| El modelo ejecuta acciones directamente | **Separación lectura / escritura**: el modelo solo lee; escribir es un plan aprobado por una persona |
| Conectar un servidor MCP y ofrecerle al modelo todo lo que el servidor anuncie | **MCP con lista fija**: nos conectamos al servidor MCP oficial de Google Calendar, pero solo llamamos 3 herramientas definidas en el código (ver el día, buscar, crear cita aprobada). Si el servidor anuncia más, el modelo no las ve |
| Modelo grande para todo | Pensado para un **modelo pequeño y rápido** (Haiku) con herramientas simples; el modelo es configurable |
| Memoria que crece sola | **Memoria con permiso**: solo lo que la profesional aprueba |

Siguiente: [seguridad →](04-seguridad.md)
