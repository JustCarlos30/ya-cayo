# 0005 · El LLM propone; nunca aprueba ni verifica

- **Estado:** vigente; ampliada por [0014](0014-asistente-multiaccion.md) (planes multiacción con aprobación)
- **Vista:** [flujo de cobro](../diagramas/cobro.svg)

## Decisión

Texto libre (`Proponer …`), audio e imágenes de una operadora autorizada se convierten con el LLM en **borradores** de `Cobrar …`. Aprobar es un comando firmado aparte (`Aprobar ID`) de la misma operadora que creó el borrador, dentro de 10 minutos. El modelo no recibe herramientas para aprobar, acreditar dinero ni cambiar consentimiento.

## Consecuencias

- Una inyección de prompt o una captura de transferencia no pueden convertirse en un cobro ni en un pago verificado.
- En `preview` no se envían medios al proveedor del modelo.
- Los modelos se configuran explícitamente (`LLM_MODEL`, `LLM_AUDIO_MODEL`); la key sola no los activa.

## Evidencia

[`packages/adapters/llm/src/interpreter.ts`](../../packages/adapters/llm/src/interpreter.ts) · [`apps/worker/src/payments/interpret.ts`](../../apps/worker/src/payments/interpret.ts) · [`packages/application/src/operations/handlers/drafts.ts`](../../packages/application/src/operations/handlers/drafts.ts) · [`packages/adapters/mongo/src/payments/lifecycle.ts`](../../packages/adapters/mongo/src/payments/lifecycle.ts)
