# 0006 · Lotes y destinatarios

- **Estado:** vigente

## Decisión

Un mensaje prepara como máximo **15 borradores**. Cada paciente debe coincidir con **exactamente un** registro: con homónimos se exige teléfono y nunca se elige por parecido. Se requiere consentimiento registrado del paciente tanto para crear como para aprobar. El emparejamiento nombre → teléfono ocurre en el servidor, no en Kapso. `BAJA` desde el número del paciente bloquea envíos futuros.

## Evidencia

[`packages/application/src/operations/handlers/drafts.ts`](../../packages/application/src/operations/handlers/drafts.ts) · [`apps/api/src/http/routes/kapso-webhook.ts`](../../apps/api/src/http/routes/kapso-webhook.ts) (BAJA)
