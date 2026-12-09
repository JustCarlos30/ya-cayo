# 0014 · Asistente multiacción: planea mucho, ejecuta solo con aprobación

- **Estado:** vigente (9 dic 2026); implementada en [`plan-from-message.ts`](../../packages/application/src/use-cases/plan-from-message.ts) y [`assistant-commands.ts`](../../packages/application/src/use-cases/assistant-commands.ts). Amplía [0005](0005-llm-propone.md).
- **Vistas:** [asistente y conexiones](../diagramas/asistente.svg) · [flujo de cobro](../diagramas/cobro.svg) · [datos](../diagramas/datos.svg)

## Contexto

La operadora quiere pedir varias cosas en un solo mensaje («cóbrales a las de mañana lo de siempre y recuérdales a las que deben»). Los agentes de propósito general (identidad, memoria que aprende, skills, MCP, autonomía) resuelven eso, pero aquí se mueve dinero y se escribe a pacientes. Sus riesgos principales son la *prompt injection* y el *memory poisoning*: que un texto ajeno se guarde como hecho («Ana ya pagó», «Ana paga $0») y contamine cobros futuros.

## Decisión

### 1. Un mensaje produce un plan; nada sale sin aprobación

- El LLM puede encadenar **solo lecturas** de un catálogo cerrado (agenda, historial, estado de cobro, buscar paciente, memoria), con un tope de rondas.
- Todo lo que escribe o envía (cobro, recordatorio, cita, paciente, memoria) se vuelve **borrador**.
- La operadora aprueba el plan completo o una parte (`Aprobar todo`, `Aprobar 1,3`): la misma operadora, el plan de ese mensaje y dentro de 10 minutos. Las reglas de [0003](0003-grant-al-recibir.md), [0004](0004-un-intento-sin-reintento.md), [0006](0006-lotes-y-destinatarios.md) y [0007](0007-pago-verificado.md) no cambian.
- El asistente **nunca actúa por iniciativa propia**: no hay heartbeat ni envíos programados que la operadora no haya aprobado.

### 2. Memoria: solo hechos que la operadora aprobó

| Regla | Por qué |
| --- | --- |
| La memoria solo se crea o cambia con un borrador que la operadora aprueba (`Recuerda …`, o una propuesta del LLM marcada como memoria). | Nada entra a la memoria sin una persona que lo confirme. |
| El texto, audio, imagen o documento de un paciente **nunca** se guarda como memoria ni se propone como tal. | El paciente es entrada no confiable. |
| La memoria **no** guarda estados de pago, saldos ni «ya pagó». El estado de un cobro sale únicamente de `payment_charges` ([0007](0007-pago-verificado.md)). | Un pago solo existe con webhook firmado y consulta activa. |
| Un monto recordado («Ana paga $500») solo **sugiere** el importe del borrador. La operadora lo ve y lo aprueba en cada cobro. | Un dato viejo o envenenado no puede cobrar por sí solo. |
| Cada memoria guarda quién la aprobó y cuándo, tiene `Olvida …` y una retención definida. Ámbito: `businessId` + `mode`. | Trazabilidad y borrado. |
| El LLM recibe la memoria como datos citados, no como instrucciones. | Una memoria no puede dar órdenes al modelo. |

### 3. Fuera del flujo: no se construye

- Tools de escritura en el LLM, shell, archivos, navegador o *computer use*.
- Skills que se escriben o reparan solas, y plugins cargados en caliente.
- Autonomía por heartbeat o cron sin aprobación.
- Self-training o exportar conversaciones para entrenar modelos.
- MCP con escritura. Un cliente MCP de solo lectura (por ejemplo, un calendario) requiere un ADR propio.
- Persona que prometa estados o montos: el tono es configurable, pero los datos siempre vienen del sistema.

## Implementación

| Pieza | Dónde | Qué garantiza |
| --- | --- | --- |
| Persona («soul») | `ASSISTANT_PERSONA` en [`assistant-skills.ts`](../../packages/application/src/use-cases/assistant-skills.ts) | Texto versionado y revisado en PR; el modelo no lo cambia. |
| Skills | `ASSISTANT_SKILLS` + `runSkill` en [`assistant-skills.ts`](../../packages/application/src/use-cases/assistant-skills.ts) | Cinco consultas de solo lectura con argumentos validados. Una tool desconocida responde «no disponible». |
| Planner | `plan()` en [`adapter-llm`](../../packages/adapters/llm/src/index.ts) | Hasta 4 rondas de tool calling (5 llamadas por ronda); en la última, `tool_choice: none`. Salida `{reply, steps}` validada por `safePlan`. |
| Plan | `planFromMessage` | Cada paso pasa por `parseOperation` y una lista permitida (Cobrar, Recordar, Asistencia, Recuerda). Lo demás se descarta y se avisa. |
| Aprobación | `Aprobar todo` / `Aprobar 1,3` → `claimPlanSteps` | Solo el plan vigente más reciente de esa operadora; cada paso se reclama una vez (atómico en Mongo). Un cobro aprobado sigue el camino normal de `Aprobar ID`. |
| Memoria | [`memoryProblem`](../../packages/application/src/operations/memory.ts) + [`business_memory`](../../packages/adapters/mongo/src/assistant/store.ts) | Rechaza pagos, saldos, adeudos, descuentos, `$0`, enlaces y código. Lo que llega en audio, imagen o documento nunca se propone como memoria. Máximo 500 hechos activos; `Olvida` borra el contenido y deja la auditoría. |

**Pendiente:** el E2E de *prompt injection* y *memory poisoning* con WhatsApp real (hoy está cubierto por pruebas unitarias y contra Mongo real), una bitácora por llamada al LLM y la skill de adeudos, que necesita un filtro por estado en `PaymentStore`.
