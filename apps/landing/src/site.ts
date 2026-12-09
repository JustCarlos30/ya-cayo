// Datos del sitio en un solo lugar. Las variables PUBLIC_* se leen en build.
export const site = {
  name: "En Corto",
  title: "En Corto · Cobra tu agenda con CoDi desde WhatsApp",
  description:
    "En Corto cobra tu agenda con CoDi desde WhatsApp: manda cobros CoDi a todos tus clientes con un mensaje y solo cuenta lo que confirma el banco.",
  locale: "es_MX",
  themeColor: "#0B0B0C",
};

/** WhatsApp de En Corto: lada + número, sin espacios ni +. Vacío = los CTA bajan a «Mira lo que hace». */
const whatsapp = (import.meta.env.PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");

export const tryHref = whatsapp
  ? `https://wa.me/${whatsapp}?text=${encodeURIComponent("Hola, quiero probar En Corto")}`
  : "#que-hace";
export const tryIsExternal = Boolean(whatsapp);
