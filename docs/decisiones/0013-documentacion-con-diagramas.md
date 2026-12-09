# 0013 · Documentación: diagramas Archify con evidencia y comprobación automática

- **Estado:** vigente (9 dic 2026)
- **Vista:** [guía de diagramas](../diagramas/README.md)

## Decisión

- Cada flujo o componente se explica con un diagrama de [Archify](../diagramas/README.md). El spec `*.TIPO.json` es la fuente; el `.svg` exportado se incrusta en el Markdown (GitHub no muestra `.html`) y el `.html` interactivo queda junto a él.
- Cada nodo que afirma algo del código lleva `sources` (ruta y líneas del repositorio). No se citan `archivo:línea` en prosa.
- Cada hecho tiene un único hogar; los demás docs enlazan. Las notas de investigación no se conservan: lo vigente pasa a un ADR y lo pendiente a [alcance](../alcance.md).
- Cada app y paquete tiene un README con su responsabilidad, su vista y sus archivos clave.
- `pnpm docs:check` falla si un enlace o imagen está roto, si un `sources` apunta a un archivo o línea inexistente, si un diagrama no tiene SVG, si un SVG no se usa en ningún Markdown o si un paquete no tiene README.

## Consecuencias

- Un PR que cambia un flujo actualiza su spec, regenera HTML y SVG y pasa `docs:check`.
- No se dibujan diagramas en Mermaid.
