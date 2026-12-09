# @yacayo/config

> Lee y valida el entorno de cada proceso. Falla al arrancar si la configuración no es coherente.

**Capa:** configuración · **Depende de:** nada · **Vista:** [paquetes](../../docs/diagramas/paquetes.svg)

| Export | Proceso |
| --- | --- |
| `readApiConfig`, `readApiPayments` | API: modo, empresa, operadoras, secretos de firma |
| `readWorkerConfig`, `readWorkerPayments` | Worker: credenciales de envío, pey, LLM, CEP |

Archivos: [`src/index.ts`](src/index.ts), [`src/business-access.ts`](src/business-access.ts), [`src/payments.ts`](src/payments.ts). Variables documentadas en [`.env.example`](../../.env.example), [Acceso](../../docs/sistema/acceso.md#configuración) y [Probar por WhatsApp](../../docs/operacion/pruebas-whatsapp.md#2-número-real).
