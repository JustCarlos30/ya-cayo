# Referencia técnica

> Para el equipo que lee o cambia el código. La versión para todos está en la [guía](../guia/01-que-es.md).

## Arquitectura y datos

| Documento | Tema |
| --- | --- |
| [Arquitectura del código](architecture.md) | Capas, puertos, adaptadores y flujos de cola |
| [Modelos](modelos.md) | Colecciones, índices, estados y retención |
| [Acceso de la operadora](acceso-empresa.md) | Sesión del chat y grant; la web entra con Google ([ADR 0020](asistente/0020-login-google.md)) |
| [Deuda de arquitectura](deuda-arquitectura.md) | Reglas por mover de capa |

## Decisiones (ADR)

| ADR | Decisión |
| --- | --- |
| [0014](asistente/0014-asistente-multiaccion.md) | Asistente con varias acciones y memoria aprobada |
| [0015](asistente/0015-conexiones-oauth.md) | Conexiones OAuth |
| [0016](asistente/0016-bot-conversacional-haiku.md) | Bot conversacional con un modelo pequeño |
| [0017](asistente/0017-cuentas-y-alta.md) | Cuentas y alta |
| [0018](asistente/0018-conexiones-mcp.md) | Conexiones por MCP: Google Calendar con lista fija de herramientas |
| [0019](asistente/0019-flujo-paciente.md) | Flujo del paciente: push o QR, confirmar o reagendar |
| [0020](asistente/0020-login-google.md) | Entrar con Google, atado al WhatsApp; panel por consultorio |

## Integraciones

| Servicio | Documento |
| --- | --- |
| WhatsApp | [Kapso](integrations/kapso.md) |
| Cobros CoDi | [pey](integrations/pey.md) |
| Comprobantes | [CEP de Banxico](integrations/cep.md) |
| Regla de pago | [Verificación de pagos](integrations/verificacion-pagos.md) |
| Calendario | [Google Calendar](integrations/google.md) |

## Probar y operar

| Documento | Tema |
| --- | --- |
| [Flujos de WhatsApp](flujos-whatsapp.md) | Cómo probar cada flujo |
| [Prueba de plantillas](prueba-plantillas.md) | Dos plantillas en un mismo chat |
| [E2E por impacto](e2e.md) | Qué recorridos corre cada cambio |
| [AWS y Terraform](aws.md) | Infraestructura y despliegues |
| [Flujo Git](git-workflow.md) | Ramas, PR y releases |
| [Seguridad y CybOps](../../SECURITY.md) | Controles de CI y operación |
| [Dudas del hackatón](dudas-hackaton.md) | Registro histórico de decisiones del plan (7–8 dic 2026) |
| [Diagramas Archify](../archify/README.md) | Diagramas interactivos (HTML) |
