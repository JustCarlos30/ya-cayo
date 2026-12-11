# Guía visual de En Corto

**[Abrir las siete vistas interactivas](index.html).** Descarga o abre `docs/archify/index.html` en el navegador. Cada diagrama también se puede abrir por separado, sin servidor, conexión ni cuenta de Archify. En la vista Markdown de GitHub puedes consultar los SVG del [mapa técnico](sistema.svg) y del [recorrido de Mariana](mariana.svg).

| Pregunta | Vista Archify | Especificación editable | Referencia del proyecto |
| --- | --- | --- | --- |
| ¿Qué hace Mariana y qué puede hacer un paciente? | [Recorrido de usuario](mariana.html) | [workflow](mariana.workflow.json) | [Acceso](../tecnico/acceso-empresa.md), [prueba en un chat](../tecnico/prueba-plantillas.md) |
| ¿Quién recibe, ejecuta y guarda cada operación? | [Arquitectura](sistema.html) | [architecture](sistema.architecture.json) | [Capas y procesos](../tecnico/architecture.md), [Docker Compose](../../compose.yaml) |
| ¿Cómo se convierte «Entrar» en una sesión? | [Secuencia de acceso](acceso.html) | [sequence](acceso.sequence.json) | [Canje y cookie](../../apps/api/src/business-access.ts), [emisión](../../apps/worker/src/business-access.ts) |
| ¿Qué pasa entre enviar un comando y recibir una respuesta? | [Mensajería](plantillas.html) | [sequence](plantillas.sequence.json) | [Comandos de operadora](../../packages/application/src/use-cases/process-next-operator-command.ts), [respuestas del paciente](../../packages/application/src/use-cases/record-test-reply.ts) |
| ¿Qué conservamos y cómo se cuenta el uso de una empresa? | [Flujo de datos](datos.html) | [dataflow](datos.dataflow.json) | [Modelos, índices y seguridad](../tecnico/modelos.md), [persistencia](../../packages/adapters/mongo/src/index.ts) |
| ¿Qué E2E corre para cada cambio? | [Selección por impacto](e2e.html) | [workflow](e2e.workflow.json) | [Política E2E](../tecnico/e2e.md), [selector](../../scripts/e2e/impact.mjs) |
| ¿Qué falta para decir «¡Ya cayó!»? | [Cobro CoDi **propuesto**](cobro-propuesto.html) | [workflow](cobro-propuesto.workflow.json) | [Plan](../tecnico/dudas-hackaton.md#recorrido-previsto-del-consultorio), [regla de verificación](../tecnico/integrations/verificacion-pagos.md) |

Las seis primeras vistas describen la implementación del árbol de trabajo local. La última describe el diseño pendiente de citas, cobro y conciliación; no acredita una operación con dinero real. Los enlaces de la tabla son locales: este corte no atribuye cambios sin commit a una revisión publicada.

## Contrato de producto que cuenta el atlas

- **Empresa: web solo autentica.** `/acceso`, `GET /auth/me`, `POST /auth/exchange` y `POST /auth/logout`; sin métricas ni botones operativos. `GET /empresa/uso`, `/templates`, `/template-tests` y `/test-chat/replies/latest` responden **404 incluso con cookie**. Tampoco se habilitan POST de plantillas ni lectura de trabajos en empresa.
- **WhatsApp es la interfaz operativa.** La operadora preautorizada escribe **Entrar**, canjea explícitamente el enlace de un uso (10 min), obtiene sesión/grant de hasta 8 h y regresa al chat: **Uso, Recordatorio, Confirmación, Última respuesta, Ayuda o Salir**.
- **La autorización precede al comando.** Kapso firmado → API → `operator_chat_commands`, con `messageKey` único por empresa/modo y grant del mismo operador/empresa/modo fijado al encolar. Sin grant, el worker pide Entrar y repetir; autenticarse después nunca ejecuta el pendiente. Revalida grant y directorio antes de ejecutar y divulgar.
- **Destinos distintos.** El worker devuelve texto a la operadora; la plantilla live solo va al paciente configurado. Preview produce salida local sin red. El paciente responde sin sesión y no cobra. Mongo calcula `usage()` internamente; el resumen llega por chat.
- **Laboratorio separado.** Sigue existiendo el laboratorio HTTP preview sin empresa y con colecciones separadas; sus rutas no son un portal de empresa. El flujo de pagos permanece propuesto.

## Actualizar una vista

1. Contrasta el cambio con la referencia de la tabla. Edita el `*.TIPO.json`, no el HTML generado. Conserva las etiquetas **Implementado** o **Propuesto** y los vínculos entre vistas.
2. Usa la skill oficial [tt-a1i/archify v3.3.5](https://github.com/tt-a1i/archify/releases/tag/v3.3.5). Su distribución es `archify.zip`; el paquete npm homónimo no es este generador. Para reproducir este corte, el SHA-256 del ZIP es `9bd02384334090925b39bd08475b08853969c123bd8d120e85eefcc11c903277`. Descomprime el ZIP y define `ARCHIFY_DIR` como la ruta de la carpeta `archify` que contiene `bin/archify.mjs`.
3. Desde la raíz del monorepo, por ejemplo para el recorrido de Mariana:

   ```sh
   export ARCHIFY_UPDATE_CHECK_DISABLED=1 ARCHIFY_UPDATE_NOTICE_DISABLED=1
   # Si no autodetecta Chromium, define ARCHIFY_CHROME con la ruta a su ejecutable.
   node "$ARCHIFY_DIR/bin/archify.mjs" finalize workflow \
     docs/archify/mariana.workflow.json docs/archify/mariana.html \
     --quality showcase --out-dir "$(mktemp -d)" --json
   ```

4. Ejecuta los renders **secuencialmente**: Archify bloquea el directorio de entrega. Usa un `--out-dir` temporal único por intento y comprueba que pasen `validate`, `deliver`, `check` y `browser-check`; los gates automatizados no sustituyen la revisión semántica de títulos, flechas y resultados. Para `sistema` y `mariana`, actualiza también su SVG con `bin/export-svg.mjs` tras el `finalize` aprobado. Conserva la especificación y su resultado juntos. `pnpm docs:check` comprueba los enlaces de Markdown.

El visor conserva las [licencias y avisos de Archify](licenses/NOTICE); los textos y flujos de En Corto son contenido del proyecto.
