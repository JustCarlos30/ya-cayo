import { $, $$, onceVisible, reduce } from "./dom.js";

export function headerOnScroll() {
  const hdr = $("#hdr");
  const onScroll = () => hdr.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/** Parte un titular en palabras enmascaradas; el lector de pantalla oye la frase completa. */
function splitWords(h) {
  const text = h.textContent.trim();
  h.setAttribute("aria-label", text);
  const words = text.split(/\s+/).flatMap((word, i) => {
    const mask = document.createElement("span");
    mask.className = "w";
    mask.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.style.setProperty("--i", String(i));
    inner.textContent = word;
    mask.append(inner);
    return i === 0 ? [mask] : [" ", mask];
  });
  h.replaceChildren(...words);
}

/** El texto sube a su lugar; los titulares entran palabra por palabra. */
export function revealCopy() {
  for (const h of $$(".never h2, .close h2")) splitWords(h);
  const items = [];
  for (const box of $$(
    ".day-open .wrap, .sc-copy, .never .wrap, .close .wrap",
  )) {
    for (const [k, c] of [...box.children].entries()) {
      c.classList.add("rv");
      if (k) c.classList.add(k === 1 ? "d1" : "d2");
      items.push(c);
    }
  }
  onceVisible(items, (el) => el.classList.add("in"), 0.2);
}

/** Cada conversación se reproduce una vez, al llegar a pantalla. */
export function playScenes() {
  onceVisible($$(".sc-chat"), (el) => el.classList.add("play"), 0.45);
}

function followPointer(el) {
  if (!el) return;
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
}

/** La luz de cada pantalla (hero y conversaciones) sigue al cursor. */
export function heroLight() {
  if (reduce) return;
  for (const el of $$(".hero, .scene")) followPointer(el);
}

/** Botones principales: leve atracción hacia el puntero. */
export function magneticButtons() {
  if (reduce || !matchMedia("(hover: hover)").matches) return;
  for (const b of $$(".btn-p")) {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 8;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 6;
      b.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    });
    b.addEventListener("pointerleave", () => {
      b.style.translate = "";
    });
  }
}
