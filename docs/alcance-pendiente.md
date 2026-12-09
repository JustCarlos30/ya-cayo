# Alcance implementado y pendiente

Corte: 8 dic 2026. Implementación local del repo; no acredita despliegue ni pruebas
con dinero real. La guía ejecutable está en [flujos WhatsApp](flujos-whatsapp.md).

| Flujo | Código entregado | Validación externa pendiente |
| --- | --- | --- |
| Acceso | Enlace de un uso, sesión, comandos con grant y salida. | Acceso del número real. |
| Pacientes | Alta, alias/teléfono, homónimos bloqueados, consentimiento y BAJA firmada. | Consentimiento y destinatario real autorizado. |
| Cobros PEY | Propuestas inmutables, lotes de hasta quince, aprobación de la creadora, POST único y estado incierto. | Cuenta CoDi activa y primer push real. |
| Conciliación | Firma Standard Webhooks, cuenta/API, dedupe, GET PAID, ID/monto/moneda/tipo, CAS y revisión. | Webhook y respuesta reales de la cuenta. |
| Pago tardío | Vencimiento consultado y conciliación posterior sin recrear cobro. | Comportamiento del proveedor en entorno real. |
| «¡Ya cayó!» | Aviso persistido atómicamente; claim único y autorización antes del envío. | Entrega real Kapso; inciertos no se reenvían. |
| Agenda y memoria | Citas, contador verificado, historial y asistencia separada. | Aceptación del recorrido por operadora. |
| Recordatorios | Fecha con zona, plantilla a destinatario dinámico, relectura de pago/consentimiento y baja. | Plantilla aprobada y entrega real. |
| Texto/voz/imagen | Intérprete opcional con Claude; audio por la transcripción de Kapso, imágenes con descarga acotada y verificada; solo propuestas. | Modelos elegidos y muestras autorizadas. |
| CEP | XML por WhatsApp, cruce con pago conciliado, sello Banxico, huellas y cadena única. | CEP positivo de perfil admitido. |
| Infra | Terraform, secretos separados PEY/LLM, roles Mongo de ocho colecciones y configuración runtime. | Credenciales, apply, red, alertas y recuperación. |
| E2E | Stack aislado, Mongo real y proveedores sintéticos; incluye cobro/conciliación y casos concurrentes. | Ensayo real autorizado con Kapso/PEY. |

No entregado como función: SPEI externo a PEY (falta fuente de conciliación),
descarga automática CEP con CAPTCHA, alta bancaria, reembolsos y perfiles CEP
no soportados. Sin esas capacidades, el sistema pide revisión; nunca los acredita
por una captura ni por texto. No hay portal operativo, agenda clínica completa,
CFDI, inventario, suscripciones ni custodia de fondos.
