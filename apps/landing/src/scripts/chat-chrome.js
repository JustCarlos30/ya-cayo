import { $, $$ } from "./dom.js";

/** Cabecera, fecha, espaciadores de hora y caja de texto de WhatsApp para cada chat. */
export function mountChatChrome() {
  for (const w of $$("[data-wa-chat]")) {
    w.prepend($("#t-head").content.cloneNode(true));
    if (w.dataset.contact) {
      $(".who b", w).textContent = w.dataset.contact;
      const av = $(".av", w);
      av.classList.add("ini");
      av.textContent = w.dataset.initials || "";
    }
    for (const m of $$(".m", w)) {
      const t = $(":scope > .t", m);
      if (!t || m.classList.contains("has-cta")) continue;
      const sp = document.createElement("span");
      sp.className = "sp";
      t.before(sp);
    }
    const th = $(".thread", w);
    // La simulación trae su propia caja de texto, que sí se usa.
    if (!w.hasAttribute("data-sim"))
      th.after($("#t-compose").content.cloneNode(true));
    const d = document.createElement("div");
    d.className = "date";
    d.textContent = "Hoy";
    th.prepend(d);
  }
}

/** El mensaje más nuevo queda a la vista; se puede subir para leer lo anterior. */
export function followNewMessages(reduce) {
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      const parent = m.target.parentElement;
      const th = parent?.closest(".thread");
      if (!th || parent !== th) continue;
      // Un mensaje más alto que el chat se lee desde arriba: se ve su inicio,
      // no su final.
      const last = [...th.children]
        .filter((c) => c.classList.contains("on"))
        .pop();
      const tall = last && last.offsetHeight > th.clientHeight - 16;
      th.scrollTo({
        top: tall
          ? last.getBoundingClientRect().top -
            th.getBoundingClientRect().top +
            th.scrollTop -
            8
          : th.scrollHeight,
        behavior: reduce ? "auto" : "smooth",
      });
    }
  }).observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
  });
}

const QR_SIZE = 25;
const finder = (a, b) =>
  `M${a} ${b}h7v7h-7zM${a + 1} ${b + 1}v5h5v-5zM${a + 2} ${b + 2}h3v3h-3z`;

/** QR de ejemplo, determinista (no es un código de pago real). */
function exampleQrPath() {
  const n = QR_SIZE;
  const corners = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ];
  const inFinder = (x, y) =>
    corners.some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cells = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (!inFinder(x, y) && rnd() > 0.52) cells.push(`M${x} ${y}h1v1h-1z`);
  return corners.map(([a, b]) => finder(a, b)).join("") + cells.join("");
}

export function drawExampleQr() {
  const d = exampleQrPath();
  for (const el of $$("[data-qr]"))
    el.innerHTML = `<svg viewBox="0 0 ${QR_SIZE} ${QR_SIZE}" aria-hidden="true" shape-rendering="crispEdges"><path fill="#0A0A0A" fill-rule="evenodd" d="${d}"/></svg>`;
}
