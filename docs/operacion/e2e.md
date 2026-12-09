# E2E por impacto

> Qué recorridos E2E corre cada cambio, y por qué.

![Selección de E2E por impacto](../diagramas/e2e.svg)

[Vista interactiva](../diagramas/e2e.html)

**Cada cambio de comportamiento señala el recorrido que lo cubre.** Reutiliza un E2E y comprueba el resultado visible para el usuario; añade otro solo si cambia la experiencia. Validaciones de campos, variantes de firma y errores de transporte se prueban en dominio o adaptador, sin Docker.

| Cambia | Recorrido | Qué comprueba |
| --- | --- | --- |
| Acceso, sesión, comandos de operadora o cobros | `business-access` | Entrar firmado, canje de un uso, cuota 429, comandos por chat, rutas operativas 404 aun con cookie, sin grant → Entrar y repetir, Salir y logout. Con `PAYMENTS_ENABLED=1` también el recorrido de cobro y el store de pagos en Mongo real. |
| Plantillas | `templates` | Recordatorio y Confirmación por chat, previews y delta de Uso. Aislado, el laboratorio HTTP. |
| Recepción de Kapso o «Confirmo» | `kapso-replies` | Dos entregas concurrentes del mismo mensaje producen un registro; Última respuesta y Uso por chat. |
| API común, configuración compartida, Compose, lockfile o ruta desconocida | Todos | Nunca un verde vacío. |
| Solo Markdown, `docs/diagramas/` o archivos estáticos en la raíz de `apps/landing/` | Ninguno | No arranca Docker; `pnpm docs:check` cubre los docs. |

```sh
pnpm e2e:plan                     # Qué selecciona el diff y por qué; sin contenedores
pnpm e2e                          # Ejecutar esa selección
pnpm e2e --base main              # Incluir lo commiteado desde el ancestro común
pnpm e2e --flow kapso-replies     # Un solo recorrido
pnpm e2e --all                    # Regresión completa
```

## Cómo corre

- **Un stack.** Un proyecto Compose por ejecución con la unión de servicios, puerto y volumen propios, `preview` y secretos efímeros. Orden: `business-access → templates → kapso-replies`; los dos últimos reutilizan el chat autenticado.
- **Sin proveedores.** La CLI fabrica webhooks firmados de una operadora y un paciente; el worker deja enlaces y respuestas en archivos privados que el runner lee sin imprimir tokens. pey se simula con un gateway de preview.
- **Limpieza siempre.** Cierra sesión y elimina proyecto y volúmenes aun si falla.
- **Selector.** Incluye archivos staged, sin stage, nuevos, borrados y ambos nombres de un renombre; si Git no puede calcular la base, falla. En PR usa la base; nightly y manual corren todo.

Concurrencia de cuotas y cambio de minuto se prueban con Mongo real y reloj controlado en [CybOps](../../SECURITY.md), no multiplicando E2E. El resultado sintético no acredita envíos reales ni pagos: para eso sigue [Probar por WhatsApp](pruebas-whatsapp.md#2-número-real).

## Añadir un recorrido

En el PR, nombra el recorrido y la aserción que fallaría con la regresión. Si es nuevo, regístralo con sus servicios en `flows`, mapea sus archivos en el selector y añade un caso de selección; las pruebas del selector detectan un script sin registrar.

## Código

| Archivo | Qué hace |
| --- | --- |
| [`scripts/e2e/impact.mjs`](../../scripts/e2e/impact.mjs) | Selector por diff |
| [`scripts/e2e/run.mjs`](../../scripts/e2e/run.mjs) | Runner: stack, recorridos y limpieza |
| [`testing/e2e/`](../../testing/e2e/README.md) | Recorridos y soporte |
| [`.github/workflows/e2e.yml`](../../.github/workflows/e2e.yml) | PR, nightly y manual |
