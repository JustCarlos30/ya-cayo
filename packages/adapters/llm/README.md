# @yacayo/adapter-llm

> Convierte texto, voz o imagen de la operadora en borradores de cobro. Propone; nunca aprueba ni verifica.

**Capa:** adaptador · **Depende de:** `application` · **Vista:** [cobro](../../../docs/diagramas/cobro.svg) · **Decisión:** [0005](../../../docs/decisiones/0005-llm-propone.md)

| Export | Qué hace |
| --- | --- |
| `createProposalInterpreter` | Cliente compatible con OpenAI: chat con salida JSON (texto e imagen) y transcripción de audio. Modelos explícitos (`LLM_MODEL`, `LLM_AUDIO_MODEL`). |
| `safeDraft` | Valida y normaliza cada propuesta antes de convertirla en borrador; las capturas de pago se descartan. |

Archivo: [`src/index.ts`](src/index.ts). Solo el worker lo usa, y solo en `live`.
