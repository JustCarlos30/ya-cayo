# @yacayo/adapter-llm

> Convierte texto, voz o imagen de la operadora en borradores de cobro. Propone; nunca aprueba ni verifica.

**Capa:** adaptador · **Depende de:** `application` · **Vista:** [cobro](../../../docs/diagramas/cobro.svg) · **Decisiones:** [0005](../../../docs/decisiones/0005-llm-propone.md), [0014](../../../docs/decisiones/0014-asistente-multiaccion.md)

| Export | Qué hace |
| --- | --- |
| `createProposalInterpreter` | Cliente compatible con OpenAI: chat con salida JSON (texto e imagen) y transcripción de audio. Modelos explícitos (`LLM_MODEL`, `LLM_AUDIO_MODEL`). |
| `safeDraft` | Valida y normaliza cada propuesta antes de convertirla en borrador; las capturas de pago se descartan. |

Archivos: [`src/interpreter.ts`](src/interpreter.ts) (transcripción e interpretación), [`src/planner.ts`](src/planner.ts) (planner del asistente: hasta 4 rondas de skills de solo lectura, [0014](../../../docs/decisiones/0014-asistente-multiaccion.md)), [`src/proposal.ts`](src/proposal.ts) (salida segura) y [`src/client.ts`](src/client.ts) (HTTP). Solo el worker lo usa, y solo en `live`.
