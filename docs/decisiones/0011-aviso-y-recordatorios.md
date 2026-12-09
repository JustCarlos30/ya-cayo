# 0011 · «¡Ya cayó!» y recordatorios: un reclamo, sin reenvío

- **Estado:** vigente
- **Vista:** [flujo de cobro](../diagramas/cobro.svg)

## Decisión

El aviso «¡Ya cayó!» se encola en el mismo cambio atómico que acredita el pago y un solo worker lo reclama. Solo se envía si la operadora sigue con sesión activa; un intento incierto no se reenvía (`Estado ID` es la recuperación visible). Los recordatorios son opcionales, se programan solo para cobros pendientes, releen pago y consentimiento justo antes de enviar y usan una plantilla aprobada.

## Consecuencias

- No se promete entrega exactamente una vez: una caída entre reclamo y envío puede dejar un aviso sin entregar.
- Un mensaje aceptado por el proveedor no se puede retirar.
- Asistencia se registra aparte y nunca modifica el pago.

## Evidencia

[`packages/application/src/use-cases/run-payment-maintenance.ts`](../../packages/application/src/use-cases/run-payment-maintenance.ts) · [`packages/adapters/mongo/src/payments/reminders.ts`](../../packages/adapters/mongo/src/payments/reminders.ts) · [`apps/worker/src/payments/flows.ts`](../../apps/worker/src/payments/flows.ts)
