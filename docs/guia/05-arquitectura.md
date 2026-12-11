# 5 · Arquitectura

> **En una frase:** dos programas en la nube de AWS (uno que **recibe** y otro que **trabaja**), una base de datos, y cinco servicios externos: WhatsApp, pagos CoDi, Banxico, Claude y Google Calendar.

## El mapa completo

```mermaid
flowchart LR
    accTitle: Mapa del sistema En Corto
    accDescr: Profesionales y pacientes usan WhatsApp vía Kapso. La API en AWS recibe y encola; el worker procesa y habla con pey, Claude, Google y Banxico. Todo se guarda en MongoDB Atlas.
    subgraph Personas
      P["👩‍⚕️ Profesional"]
      C["🧑 Paciente"]
    end
    subgraph Externos["Servicios externos"]
      K["Kapso<br/>(WhatsApp Business)"]
      PEY["pey<br/>(cobros CoDi)"]
      AI["Claude<br/>(IA de Anthropic)"]
      G["Google Calendar<br/>(servidor MCP)"]
      BX["Banxico CEP<br/>(comprobantes)"]
    end
    subgraph AWS["AWS · us-east-2"]
      CF["CloudFront + firewall"]
      API["API<br/>recibe y encola"]
      WK["Worker<br/>procesa"]
      SM["Secrets Manager<br/>(llaves)"]
      WEB["Landing<br/>(sitio estático)"]
    end
    DB[("MongoDB Atlas<br/>datos y filas de trabajo")]
    P & C <--> K
    K -->|avisos firmados| CF --> API
    PEY -->|avisos de pago firmados| CF
    P -->|portal: alta, acceso, panel| CF
    API --> DB
    WK <--> DB
    WK --> K
    WK <--> PEY
    WK <--> AI
    WK <--> G
    WK <--> BX
    SM -.-> API & WK
```

## Las piezas, explicadas sin tecnicismos

| Pieza | Analogía | Qué hace |
| --- | --- | --- |
| **API** | La recepción | Recibe mensajes de WhatsApp y avisos de pago, revisa que sean auténticos, los anota en la fila y contesta «recibido». También sirve el portal web. |
| **Worker** | El equipo de atrás | Toma cada trabajo de la fila: habla con la IA, crea cobros, verifica pagos, manda mensajes. |
| **MongoDB Atlas** | El archivero | Guarda pacientes, cobros, sesiones y las filas de trabajo. Borra solo lo temporal. |
| **Kapso** | El conmutador de WhatsApp | Conecta con WhatsApp Business: entrega y recibe mensajes, botones, audios y fotos. |
| **pey** | La caja | Crea los cobros CoDi (al celular o con QR) y avisa cuando se pagan. |
| **Claude** | El asistente | Entiende lo que pide la profesional y propone planes. Modelo configurable (Haiku o Sonnet). |
| **Google Calendar (MCP)** | La agenda de la profesional | Se conecta por **MCP** (Model Context Protocol), el estándar abierto para conectar agentes de IA con herramientas. Se lee para ofrecer horarios y se escribe solo con aprobación. |
| **Banxico CEP** | El comprobante oficial | Respaldo para transferencias entre bancos. |
| **CloudFront + WAF** | La puerta con guardia | Entrada única con HTTPS y firewall. |
| **Secrets Manager** | La caja fuerte | Guarda las llaves de cada servicio. |
| **Landing** | El escaparate | La página que explica el producto. |

## Un mensaje de punta a punta

1. La profesional escribe en WhatsApp.
2. Kapso le pasa el mensaje firmado a la **API**.
3. La API verifica la firma, lo anota en la **fila** y contesta «recibido» (en milisegundos).
4. En menos de un segundo, el **worker** lo toma.
5. Revisa que la sesión siga vigente y llama a **Claude** con las herramientas permitidas.
6. Claude consulta lo que necesita y propone un plan.
7. El worker manda la respuesta por **Kapso** con botones «Aprobar / No».
8. Con el «Aprobar», el worker crea el cobro en **pey** y le escribe al paciente.

```mermaid
sequenceDiagram
    accTitle: Recorrido de un mensaje por el sistema
    accDescr: El mensaje entra por Kapso, la API lo encola, el worker lo procesa con Claude y responde por Kapso.
    actor P as Profesional
    participant K as Kapso
    participant A as API
    participant D as Fila (Mongo)
    participant W as Worker
    participant AI as Claude
    P->>K: «Cóbrale a Valeria»
    K->>A: Mensaje firmado
    A->>A: ¿Firma válida?
    A->>D: Encola
    A-->>K: 200 recibido
    W->>D: Toma el trabajo
    W->>AI: Mensaje + herramientas
    AI-->>W: Plan propuesto
    W->>K: Respuesta con [Aprobar] [No]
    K->>P: 📱
```

## Cómo está organizado el código

El código sigue **Clean Architecture**: las reglas del negocio están en el centro y no dependen de WhatsApp, de la base de datos ni de AWS. Así se puede cambiar un proveedor sin tocar las reglas (por ejemplo, el calendario se conecta por MCP detrás del mismo «enchufe» que usaría cualquier otro proveedor).

```mermaid
flowchart TB
    accTitle: Capas del código
    accDescr: Las apps usan adaptadores; los adaptadores implementan los puertos de la capa de aplicación; el dominio está en el centro sin dependencias.
    APPS["apps/ · api, worker, landing<br/>arman todo"] --> ADP["packages/adapters/ · kapso, pey, cep,<br/>llm, google, mongo, cipher"]
    APPS --> APP
    ADP --> APP["packages/application/ · casos de uso y puertos"]
    APP --> DOM["packages/domain/ · reglas puras<br/>(cobros, dinero, citas)"]
```

| Carpeta | Contenido |
| --- | --- |
| `apps/api` | Servidor web: webhooks, portal (`/alta`, `/vincular`, `/conectar`, `/panel` con Entrar con Google) |
| `apps/worker` | El proceso de fondo |
| `apps/landing` | La landing (Astro) |
| `packages/domain` | Reglas del negocio, sin conexión a nada |
| `packages/application` | Casos de uso: cobrar, verificar, el agente, el flujo del paciente |
| `packages/adapters/*` | Un adaptador por servicio externo |
| `infra/aws` | La nube descrita como código (Terraform) |
| `testing/e2e` | Recorridos completos con simuladores |

## Cómo se publica un cambio

1. Se crea una rama y un *pull request*.
2. Corren las pruebas y los controles de seguridad.
3. Se integra a `main`.
4. Se construyen las imágenes y se publica la landing.
5. Para producción, una persona **aprueba** el despliegue en GitHub.
6. AWS reemplaza los contenedores sin apagar el servicio.

```mermaid
flowchart LR
    accTitle: De un cambio a producción
    accDescr: Rama, pruebas, integración a main, construcción de imágenes, aprobación manual y despliegue en AWS.
    B["Rama + PR"] --> T["Pruebas y<br/>seguridad"] --> M["main"] --> I["Imágenes +<br/>landing"] --> A{"👤 Aprobación"} --> D["AWS ECS<br/>despliega"]
```

Detalle técnico: [arquitectura del código](../tecnico/architecture.md) · [AWS y Terraform](../tecnico/aws.md).

Siguiente: [tareas →](06-tareas.md)
