# Diagramas

Todos los diagramas de En Corto se generan con [Archify](https://github.com/tt-a1i/archify/releases/tag/v3.3.5) v3.3.5. Cada uno tiene tres archivos con el mismo nombre:

| Archivo | Para qué |
| --- | --- |
| `<id>.<tipo>.json` | **Fuente editable.** Es lo único que se edita a mano. |
| `<id>.svg` | Imagen que se incrusta en los Markdown y que GitHub muestra. |
| `<id>.html` | Vista interactiva sin servidor: explicaciones, fuentes y navegación entre vistas. Ábrela descargándola o desde [el índice](index.html). |

| Vista | Tipo | Se usa en |
| --- | --- | --- |
| [recorrido](recorrido.svg) | workflow | [Probar por WhatsApp](../operacion/pruebas-whatsapp.md) |
| [sistema](sistema.svg) | architecture | [Arquitectura](../sistema/arquitectura.md) |
| [paquetes](paquetes.svg) | architecture | [Arquitectura · Capas](../sistema/arquitectura.md#capas) |
| [acceso](acceso.svg) | sequence | [Acceso](../sistema/acceso.md) |
| [mensajeria](mensajeria.svg) | sequence | [Mensajería](../sistema/mensajeria.md) |
| [datos](datos.svg) | dataflow | [Datos](../sistema/datos.md) |
| [asistente](asistente.svg) | dataflow | [ADR 0014](../decisiones/0014-asistente-multiaccion.md) · [ADR 0015](../decisiones/0015-conexiones-oauth.md) |
| [cobro](cobro.svg) | workflow | [Cobros](../sistema/cobros.md) |
| [cobro-estados](cobro-estados.svg) | lifecycle | [Cobros · Estados](../sistema/cobros.md#estados) |
| [aws](aws.svg) | architecture | [AWS y Terraform](../operacion/aws.md) |
| [ci](ci.svg) | workflow | [Git y CI](../operacion/git-y-ci.md) |
| [e2e](e2e.svg) | workflow | [E2E](../operacion/e2e.md) |

## Reglas

- **Evidencia en `sources`.** Cada nodo que afirma algo del código cita 1–3 rutas del repositorio con líneas. `meta.repository.revision` fija el commit contra el que Archify verifica esas líneas. No se escriben `archivo:línea` en la prosa.
- **Estado honesto.** Lo no implementado se marca «Propuesto».
- **Navegación.** `href` entre vistas usa solo nombres de este directorio; `meta.parentHref` apunta a `index.html`.
- `pnpm docs:check` comprueba que cada spec tenga su SVG y su HTML, que cada SVG se use en algún Markdown y que cada `sources` exista en el árbol actual con esas líneas.

## Actualizar una vista

1. Descarga `archify.zip` de la [release v3.3.5](https://github.com/tt-a1i/archify/releases/tag/v3.3.5) y comprueba su SHA-256: `9bd02384334090925b39bd08475b08853969c123bd8d120e85eefcc11c903277`. Descomprímelo y define `ARCHIFY_DIR` como la carpeta `archify` que contiene `bin/archify.mjs`.
2. Si no hay Chrome en el `PATH`, define `ARCHIFY_CHROME` (sirve el Chromium de Playwright: `~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`).
3. Edita el `*.json`. Si citas código nuevo, haz commit primero y actualiza `meta.repository.revision` a ese commit.
4. Regenera, en serie:

   ```sh
   pnpm docs:diagrams cobro cobro-estados   # o sin argumentos para todos
   pnpm docs:check
   ```

   `docs:diagrams` corre `finalize` (validación, entrega, `check` y `browser-check`) y exporta el SVG. Los gates automáticos no sustituyen leer el diagrama contra el código.

El visor conserva las [licencias y avisos de Archify](licenses/NOTICE); los textos y flujos son contenido del proyecto.
