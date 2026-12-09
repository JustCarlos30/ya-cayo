# En Corto

Cobros CoDi a toda tu agenda, desde WhatsApp. En Corto recuerda citas, propone cobros, los manda con pey cuando la profesional los aprueba y avisa «¡Ya cayó!» solo cuando el banco confirma el pago.

![Mapa del sistema](docs/diagramas/sistema.svg)

La empresa opera por WhatsApp; la web solo autentica ([0001](docs/decisiones/0001-whatsapp-opera-web-autentica.md)). Un pago cuenta solo con webhook firmado de pey **y** consulta activa `PAID` ([0007](docs/decisiones/0007-pago-verificado.md)).

## Estructura

Monorepo TypeScript con pnpm y Turbo, en capas (Clean Architecture): las dependencias apuntan hacia `domain`.

![Dependencias entre paquetes](docs/diagramas/paquetes.svg)

| Ruta | Qué es | Capa |
| --- | --- | --- |
| [`apps/api`](apps/api/README.md) | HTTP: acceso por enlace, webhooks firmados de Kapso y pey, `/health` | Composición |
| [`apps/worker`](apps/worker/README.md) | Cola en Mongo: comandos, plantillas, cobros, verificación y avisos | Composición |
| [`apps/landing`](apps/landing/README.md) | Landing del producto | — |
| [`packages/domain`](packages/domain/README.md) | Tipos y reglas puras, sin E/S | Dominio |
| [`packages/application`](packages/application/README.md) | Casos de uso y puertos | Aplicación |
| [`packages/config`](packages/config/README.md) | Lectura y validación del entorno | Configuración |
| [`packages/adapters/kapso`](packages/adapters/kapso/README.md) | WhatsApp: envío, receptor y medios | Adaptador |
| [`packages/adapters/pey`](packages/adapters/pey/README.md) | Cobros CoDi | Adaptador |
| [`packages/adapters/cep`](packages/adapters/cep/README.md) | Validación de XML CEP con Banxico | Adaptador |
| [`packages/adapters/llm`](packages/adapters/llm/README.md) | Propuestas desde texto, voz o imagen | Adaptador |
| [`packages/adapters/mongo`](packages/adapters/mongo/README.md) | Persistencia, índices y colas | Adaptador |
| [`testing/e2e`](testing/e2e/README.md) | Recorridos E2E sobre Docker Compose | Pruebas |
| [`scripts`](scripts) | Runner E2E, selectores, docs y GCP | Herramientas |
| [`infra/gcp`](infra/gcp) | Terraform: bootstrap, foundation, atlas y runtime | Infra |
| [`docs`](docs/README.md) | Índice, ADRs y diagramas | Documentación |

## Empezar

Requisitos: Node 22 (`.node-version`), pnpm 9 y Docker Compose.

```sh
pnpm install
cp .env.example .env   # sin credenciales basta para el modo preview
pnpm check             # lint, typecheck, build, tests y enlaces de docs
pnpm e2e --all         # demo sintética completa en un stack aislado
pnpm landing           # landing en http://127.0.0.1:4173
```

El runner E2E simula WhatsApp firmado en `preview` y elimina el stack al terminar; no acredita envíos reales. Para probar un chat real sigue [Probar por WhatsApp](docs/operacion/pruebas-whatsapp.md).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm build` / `typecheck` / `lint` / `test` | Tareas de Turbo en todos los paquetes |
| `pnpm format` | Formatea con Biome |
| `pnpm check` | Las verificaciones de código del CI de PR |
| `pnpm e2e:plan` | Explica qué recorridos E2E selecciona el diff |
| `pnpm e2e` | Ejecuta esos recorridos |
| `pnpm docs:check` | Enlaces, README por paquete y diagramas ligados al código |
| `pnpm docs:diagrams [id]` | Regenera diagramas Archify (HTML + SVG) |
| `pnpm clean` | Borra `dist` y cachés de Turbo |

## Documentación

Empieza por el [índice](docs/README.md): cada pregunta tiene su diagrama, su doc y el código que lo respalda.

- **Sistema:** [arquitectura](docs/sistema/arquitectura.md) · [acceso](docs/sistema/acceso.md) · [mensajería](docs/sistema/mensajeria.md) · [datos](docs/sistema/datos.md) · [cobros](docs/sistema/cobros.md)
- **Operación:** [probar por WhatsApp](docs/operacion/pruebas-whatsapp.md) · [E2E](docs/operacion/e2e.md) · [GCP](docs/operacion/gcp.md) · [Git y CI](docs/operacion/git-y-ci.md) · [seguridad](SECURITY.md)
- **Decisiones y alcance:** [ADRs](docs/decisiones/README.md) · [alcance](docs/alcance.md) · [producto](PRODUCT.md)
- **Integraciones:** [Kapso](docs/integraciones/kapso.md) · [pey](docs/integraciones/pey.md) · [CEP](docs/integraciones/cep.md)
