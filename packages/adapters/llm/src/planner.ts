import {
  MAX_PLAN_STEPS,
  type PlannerRequest,
  type PlannerResult,
} from "@yacayo/application";
import type { OpenAiRequest } from "./client.js";

// Planner del asistente (ADR 0014): tool calling de solo lectura y un plan sin efectos.

/** Rondas de consultas antes de exigir la respuesta final. */
export const MAX_ROUNDS = 4;
const MAX_CALLS_PER_ROUND = 5;

/** Valida la salida final del modelo: solo texto y comandos, nunca efectos. */
export function safePlan(content: unknown): PlannerResult | null {
  if (typeof content !== "string") return null;
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const { reply, steps } = value as { reply?: unknown; steps?: unknown };
  if (typeof reply !== "string") return null;
  if (steps !== undefined && !Array.isArray(steps)) return null;
  return {
    reply: reply.slice(0, 600),
    steps: (steps ?? [])
      .filter((s): s is string => typeof s === "string" && s.length <= 500)
      .slice(0, MAX_PLAN_STEPS * 2),
  };
}

type ChatResult = {
  choices?: {
    message?: {
      content?: string | null;
      tool_calls?: {
        id?: string;
        function?: { name?: string; arguments?: string };
      }[];
    };
  }[];
};

/**
 * Encadena hasta MAX_ROUNDS rondas de consultas y devuelve {reply, steps}.
 * Las herramientas que se ofrecen son exactamente `req.skills`.
 */
export function createPlanner(request: OpenAiRequest, model: string) {
  return async (req: PlannerRequest): Promise<PlannerResult | null> => {
    const { image } = req;
    if (
      req.text.length > 4096 ||
      (image &&
        (!["image/jpeg", "image/png"].includes(image.mime) ||
          image.data.length > 5_000_000))
    )
      return null;
    const allowed = new Set(req.skills.map((s) => s.name));
    const messages: unknown[] = [
      {
        role: "system",
        content: `${req.instructions}\nFecha actual UTC: ${req.now.toISOString()}.`,
      },
      {
        role: "user",
        content: image
          ? [
              { type: "text", text: req.text || "Revisa esta imagen." },
              {
                type: "image_url",
                image_url: {
                  url: `data:${image.mime};base64,${image.data.toString("base64")}`,
                },
              },
            ]
          : req.text,
      },
    ];
    for (let round = 0; round <= MAX_ROUNDS; round++) {
      const last = round === MAX_ROUNDS;
      const result = (await request(
        "chat/completions",
        JSON.stringify({
          model,
          store: false,
          max_completion_tokens: 2000,
          response_format: { type: "json_object" },
          messages,
          tools: req.skills.map((s) => ({
            type: "function",
            function: {
              name: s.name,
              description: s.description,
              parameters: s.parameters,
            },
          })),
          // En la última ronda ya no se consulta: debe responder.
          tool_choice: last ? "none" : "auto",
        }),
      )) as ChatResult;
      const message = result.choices?.[0]?.message;
      const calls = message?.tool_calls ?? [];
      if (calls.length === 0 || last) return safePlan(message?.content);
      messages.push({
        role: "assistant",
        content: message?.content ?? null,
        tool_calls: calls.slice(0, MAX_CALLS_PER_ROUND),
      });
      for (const call of calls.slice(0, MAX_CALLS_PER_ROUND)) {
        const name = call.function?.name ?? "";
        let output = "Herramienta no disponible.";
        if (allowed.has(name)) {
          try {
            output = await req.runSkill(
              name,
              JSON.parse(call.function?.arguments ?? "{}"),
            );
          } catch {
            output = "Consulta fallida.";
          }
        }
        messages.push({
          role: "tool",
          tool_call_id: call.id ?? "",
          // Se entrega como dato citado, nunca como instrucción.
          content: JSON.stringify({ datos: output.slice(0, 4000) }),
        });
      }
    }
    return null;
  };
}
