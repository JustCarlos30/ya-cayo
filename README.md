# En Corto

**Cobra las citas de tu consultorio por WhatsApp con CoDi. «¡Ya cayó!» llega solo cuando el banco confirma.**

```mermaid
flowchart LR
    accTitle: En Corto en una línea
    accDescr: La profesional pide, la IA propone, ella aprueba, el paciente paga con CoDi y el banco confirma.
    A["👩‍⚕️ Pide por WhatsApp"] --> B["🧠 La IA propone"] --> C["👍 Ella aprueba"] --> D["📱 El paciente paga<br/>con CoDi"] --> E["🏦 Doble verificación"] --> F["✅ «¡Ya cayó!»"]
```

## En 30 segundos

- **Para quién:** profesionales independientes que agendan y cobran por WhatsApp (nutriólogas, psicólogos, fisioterapeutas…).
- **El problema:** pasar la CLABE a mano y creer en capturas de pantalla de «ya te pagué».
- **La solución:** un asistente en WhatsApp que entiende texto, voz y fotos, propone cobros CoDi, los manda **solo con aprobación** y confirma cada pago **dos veces** con el proveedor.
- **Lo diferente:** la IA propone, la persona decide y el servidor verifica. Una captura nunca cuenta como pago.

## Documentación

| Para todos | Para el equipo técnico |
| --- | --- |
| [1 · Qué es](docs/guia/01-que-es.md) | [Índice técnico](docs/tecnico/README.md) |
| [2 · Cómo funciona](docs/guia/02-como-funciona.md) | [Arquitectura del código](docs/tecnico/architecture.md) |
| [3 · El asistente y su loop](docs/guia/03-asistente.md) | [Decisiones (ADR)](docs/tecnico/README.md#decisiones-adr) |
| [4 · Seguridad y datos](docs/guia/04-seguridad.md) | [Seguridad y CybOps](SECURITY.md) |
| [5 · Arquitectura](docs/guia/05-arquitectura.md) | [AWS y Terraform](docs/tecnico/aws.md) |
| [6 · Tareas (YC-01 a YC-12)](docs/guia/06-tareas.md) | [Integraciones](docs/tecnico/README.md#integraciones) |
| [7 · Demo del hackatón](docs/guia/07-demo-hackaton.md) | [Flujos de WhatsApp](docs/tecnico/flujos-whatsapp.md) |

## Estado

| | |
| --- | --- |
| Asistente por WhatsApp y portal web | ✅ Desplegado en AWS |
| Cobro CoDi (push y QR) y doble verificación | 🟡 Programado y probado con simuladores |
| Primer pago real de punta a punta | ⏳ Pendiente de la cuenta CoDi productiva |

Detalle: [tareas del proyecto](docs/guia/06-tareas.md).

---

## Para desarrolladores

Monorepo TypeScript (pnpm + Turbo) con Clean Architecture: las dependencias apuntan hacia `packages/domain`.

```text
apps/          api (webhooks + portal) · worker (procesos de fondo) · landing (Astro)
packages/      domain · application · config · adapters/{kapso, pey, cep, llm, google, mongo, cipher, mcp}
infra/aws/     Terraform: bootstrap, foundation, atlas, runtime, site
testing/e2e/   Recorridos completos con simuladores
docs/          guia/ (para todos) · tecnico/ (referencia) · archify/ (diagramas HTML)
```

**Requisitos:** Node 22, pnpm 9 y Docker Compose.

```sh
pnpm install
pnpm setup:tools       # gitleaks (pre-commit) y Terraform
cp .env.example .env   # sin credenciales basta para el modo preview
pnpm check             # lint, tipos, build, pruebas y enlaces de docs
pnpm e2e --all         # demo sintética completa: sin mensajes ni dinero reales
pnpm landing           # landing en http://127.0.0.1:4173
```

| Comando | Qué hace |
| --- | --- |
| `pnpm build` / `typecheck` / `lint` / `test` | Tareas de Turbo en todos los paquetes |
| `pnpm format` | Formatea con Biome |
| `pnpm check` | Lo mismo que el CI de cada PR |
| `pnpm e2e:plan` / `pnpm e2e` | Explica / ejecuta los recorridos E2E que toca el cambio |
| `pnpm docs:check` | Verifica los enlaces de la documentación |
| `pnpm oauth:keys` | Genera el par de llaves que cifra las conexiones OAuth |
| `pnpm secrets:scan` | Busca secretos en todo el historial |
| `pnpm clean` | Borra `dist` y cachés |

**Landing:** `apps/landing` genera un sitio estático. Variables de build opcionales: `SITE_URL`, `PUBLIC_WHATSAPP` y `PUBLIC_REPO_URL`.
