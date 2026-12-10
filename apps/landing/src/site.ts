// Datos del sitio en un solo lugar. Las variables PUBLIC_* se leen en build.
export const site = {
  name: "En Corto",
  title: "En Corto · Cobra tu agenda con CoDi desde WhatsApp",
  description:
    "En Corto es tu asistente en WhatsApp: cobra tu agenda con CoDi en una línea y solo cuenta lo que confirma el banco. Sin pedir capturas ni revisar el banco.",
  locale: "es_MX",
  themeColor: "#0B0B0C",
};

const env = (k: string) => (import.meta.env[k] ?? "").trim();

/** Repositorio público: «Ver el código» en cabecera, cierre y pie. */
export const repoUrl = (
  env("PUBLIC_REPO_URL") || "https://github.com/JustCarlos30/ya-cayo"
).replace(/\/$/, "");

/** Quién lo hizo (pie). Vacío = no se muestra. */
export const author = env("PUBLIC_AUTHOR");

/** WhatsApp de En Corto: lada + número, sin espacios ni +. Vacío = solo la simulación. */
const whatsapp = env("PUBLIC_WHATSAPP").replace(/\D/g, "");
export const whatsappHref = whatsapp
  ? `https://wa.me/${whatsapp}?text=${encodeURIComponent("Hola, quiero probar En Corto")}`
  : "";

/** «Pruébalo» siempre lleva a la simulación dentro de la página. */
export const tryHref = "#pruebalo";

/**
 * Prueba de un cobro real (banda «El primer ¡Ya cayó! de verdad»). Solo se muestra con
 * monto y folio reales: nunca se inventa. El enlace al CEP es opcional.
 */
export const proof = {
  amount: env("PUBLIC_PROOF_AMOUNT"),
  folio: env("PUBLIC_PROOF_FOLIO"),
  date: env("PUBLIC_PROOF_DATE"),
  cepUrl: env("PUBLIC_PROOF_CEP_URL"),
};
export const hasProof = Boolean(proof.amount && proof.folio);
