export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Ejecuta fn tras ms, o de inmediato con movimiento reducido. */
export const later = (ms, fn) => (reduce ? fn() : setTimeout(fn, ms));

/** Llama fn una vez cuando cada elemento entra en pantalla. */
export function onceVisible(els, fn, threshold = 0.35) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        fn(e.target);
      }
    },
    { threshold },
  );
  for (const el of els) io.observe(el);
}
