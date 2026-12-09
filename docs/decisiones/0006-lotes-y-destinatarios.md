# 0006 · Lotes y destinatarios

- **Estado:** vigente

## Decisión

Un mensaje prepara como máximo **15 borradores**. Cada paciente debe coincidir con **exactamente un** registro: con homónimos se exige teléfono y nunca se elige por parecido. Se requiere consentimiento registrado del paciente tanto para crear como para aprobar. El emparejamiento nombre → teléfono ocurre en el servidor, no en Kapso. `BAJA` desde el número del paciente bloquea envíos futuros.

## Evidencia

[`packages/application/src/operations.ts`](../../packages/application/src/operations.ts) · [`apps/api/src/index.ts`](../../apps/api/src/index.ts) (BAJA)
