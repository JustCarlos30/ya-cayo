# 0016 · Bot conversacional con Haiku y herramientas precisas

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/03-asistente.md)

- **Estado:** vigente (9 dic 2026). Amplía [0014](0014-asistente-multiaccion.md) y [0015](0015-conexiones-oauth.md).
- **Especificación del agente:** [`packages/application/AGENTS.md`](../../../packages/application/AGENTS.md).

## Contexto

Hasta ahora el bot respondía a comandos fijos (`Ayuda`, `Cobrar …`) y el modelo
solo entraba con `Proponer …`. El objetivo del producto es que la operadora hable
normal por WhatsApp («¿quién me debe?», «cóbrales a los de hoy») y el bot entienda,
consulte, recuerde y proponga.

## Decisión

1. **Todo texto libre de una operadora autenticada va al asistente.** Los comandos
   exactos siguen yendo directo, sin modelo. Un texto nunca se interpreta como
   comando por parecido («quiero ayuda» no ejecuta `Ayuda`).
2. **Modelo pequeño: Claude Haiku 5.5** (`claude-haiku-5-5`), con la idea de
   *small language models* para agentes: herramientas pocas y de un solo propósito,
   ruteo explícito intención → herramienta en la persona, salida final por la
   herramienta estricta `responder`, `effort: "low"` y máximo 4 rondas. Sin
   respaldo del lado del servidor: Haiku no lo tiene.
3. **`AGENTS.md` es la especificación** de persona y herramientas; un test falla si
   el código y el documento dejan de coincidir.
4. **Memoria:** la de 0014, sin cambios: solo hechos que la operadora aprueba, sin
   pagos ni saldos, y nada que llegue en medios.
5. **Conexiones:** Google Calendar por OAuth (0015) como primera. Las lecturas de
   una conexión las usa el modelo directo; cualquier escritura (crear un evento,
   mandar un mensaje) será un paso del plan con aprobación, nunca dentro del loop.
   Un cliente MCP genérico sigue esta misma regla y requiere su propio cambio.

## Consecuencias

- Hace falta la API key de Anthropic (`encorto-test/llm-api-key`) y
  `llm = { model = "claude-haiku-5-5" }` en runtime.
- Mientras el asistente dependa de los cobros (`payments`), activarlo exige la
  configuración de pey. Separar las consultas de agenda y memoria de pey queda
  pendiente.
- Sin asistente configurado, el texto libre recibe «El asistente todavía no está
  activado» en lugar de silencio.
