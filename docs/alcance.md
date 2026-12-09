# Alcance

> Qué está implementado, qué falta validar con proveedores reales y qué queda fuera.

Corte: 9 dic 2026. Todo lo implementado está probado con E2E sintético y Mongo real; **nada se ha desplegado ni cobrado con dinero real**. Lo que queda fuera está en [0012](decisiones/0012-fuera-de-alcance.md).

| Flujo | Implementado | Falta validar con proveedores reales |
| --- | --- | --- |
| [Acceso](sistema/acceso.md) | Enlace de un uso, sesión, grant al recibir, Salir. | Número real de la operadora. |
| Pacientes | Alta, alias y teléfono, homónimos bloqueados, consentimiento y BAJA. | Consentimiento y destinatario real. |
| [Cobros](sistema/cobros.md) | Borradores inmutables, lotes de 15, aprobación de la creadora, POST único, `unknown`. | Cuenta CoDi activa y primer push real. |
| Conciliación | Firma Standard Webhooks, cuenta y API, dedupe, GET `PAID`, compare-and-set, revisión. | Webhook y respuesta reales de la cuenta. |
| Pago tardío | Vencimiento local y conciliación posterior sin recrear cobro. | Comportamiento real de pey tras vencer. |
| «¡Ya cayó!» | Aviso atómico, reclamo único, autorización antes de enviar. | Entrega real por Kapso. |
| Agenda y memoria | Citas, historial y asistencia separada. | Aceptación de la operadora. |
| Recordatorios | Fecha con zona, plantilla, relectura de pago y consentimiento. | Plantilla aprobada y entrega real. |
| Texto, voz e imagen | LLM opcional, descarga acotada y verificada, solo propuestas. | Modelos elegidos y muestras autorizadas. |
| [CEP](integraciones/cep.md) | XML por WhatsApp, cruce con pago conciliado, sello Banxico, cadena única. | Un CEP positivo de perfil admitido. |
| [Infra](operacion/aws.md) | Terraform de 4 stacks en AWS (ECS Fargate, ALB, Secrets Manager), credenciales temporales y roles Mongo por colección. | Credenciales, `apply`, red, alertas y recuperación. |

## Pendiente de implementar

- Conciliar SPEI ajeno a pey (no hay fuente de datos).
- Descargar CEP automáticamente (requiere CAPTCHA); perfiles CEP distintos de tipos 1, 35 y 36.
- Cruzar capturas de transferencia con transacciones `PAID` (hoy se rechazan).
- WhatsApp Flow «¿Usas CoDi?» y lectura de `list_reply` / quick reply de plantilla (formato sin confirmar).
- Recuperar automáticamente avisos o recordatorios `unknown` (hoy es manual con `Estado ID`).
- Política de conservación, eliminación y respaldos de contactos y registro financiero.

## Preguntas abiertas a pey

- ¿`metadata.trackingKey` es la clave SPEI que acepta el CEP y cómo se distingue un pago del mismo banco (sin CEP)?
- ¿Cuál es la política de reintentos del webhook?
- ¿Cómo afectan comisiones y propinas a `amount`?
- ¿Hay sandbox?
- ¿Qué pasa con un cobro `PENDING` después de su expiración?
