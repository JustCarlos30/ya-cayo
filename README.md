# En Corto

Cobros CoDi a toda tu agenda, desde WhatsApp. En Corto recuerda citas, propone cobros, los manda con pey cuando la profesional los aprueba y avisa «¡Ya cayó!» solo cuando el banco confirma el pago.

**Decisión de producto:** la empresa opera por WhatsApp; la web solo autentica. «Confirmo» del paciente registra una respuesta; no acredita un pago ni autoriza un cobro CoDi.

## Estructura

Monorepo TypeScript con pnpm y Turbo, en capas (Clean Architecture): las dependencias apuntan hacia `domain`.

```text
apps/
  api/            HTTP: acceso por enlace, webhooks firmados de Kapso y pey, /health
  worker/         Cola en Mongo: comandos de la operadora, plantillas, cobros y verificación
  landing/        Landing en Astro (sitio estático, animaciones y SEO)
packages/
  domain/         Tipos y reglas puras, sin E/S
  application/    Casos de uso y puertos
  config/         Lectura y validación del entorno
  adapters/
    kapso/        WhatsApp (envío, receptor, medios)
    pey/          Cobros CoDi
    cep/          Validación de XML CEP de Banxico
    llm/          Propuestas de cobro desde texto, voz o imagen
    mongo/        Persistencia, índices y colas
testing/e2e/      Recorridos E2E sobre Docker Compose
scripts/          Runner E2E por impacto, CybOps, AWS y utilidades
infra/aws/        Terraform: bootstrap, foundation (ECR, ALB, secretos), Atlas y runtime (ECS Fargate)
docs/             Documentación (índice en docs/README.md)
```

## Empezar

Requisitos: Node 22 (`.node-version`), pnpm 9 y Docker Compose.

```sh
pnpm install
pnpm setup:tools       # gitleaks (hook pre-commit) y Terraform
cp .env.example .env   # sin credenciales basta para el modo preview
pnpm check             # lint, typecheck, build, tests y enlaces de docs
pnpm e2e --all         # demo sintética completa en un stack aislado
pnpm landing           # landing en http://127.0.0.1:4173 (Astro dev)
```

El runner E2E simula WhatsApp firmado en `preview` y elimina el stack al terminar; no acredita envíos reales. Para probar un chat real sigue [la guía de plantillas](docs/prueba-plantillas.md).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm build` / `typecheck` / `lint` / `test` | Tareas de Turbo en todos los paquetes |
| `pnpm format` | Formatea con Biome |
| `pnpm check` | Las verificaciones de código del CI de PR |
| `pnpm e2e:plan` | Explica qué recorridos E2E selecciona el diff |
| `pnpm e2e` | Ejecuta esos recorridos |
| `pnpm docs:check` | Verifica enlaces internos de la documentación |
| `pnpm clean` | Borra `dist` y cachés de Turbo |
| `pnpm setup:tools` | Instala gitleaks y Terraform verificados en `.tools/bin` |
| `pnpm secrets:scan` | Busca secretos en todo el historial con gitleaks |

## Interfaces HTTP

La web ofrece `/acceso` y sus recursos, `POST /auth/exchange`, `GET /auth/me` y `POST /auth/logout`. En empresa, `/empresa/uso`, `/templates`, `/template-tests` y `/test-chat/replies/latest` no son rutas operativas, **incluso con cookie**. `/health`, `/webhooks/kapso` y el webhook de pey son interfaces técnicas. Solo el laboratorio `preview` sin empresa conserva diagnósticos HTTP. Las cookies nunca se copian a WhatsApp.

`BUSINESS_CHAT_PHONE` es opcional: teléfono público internacional del negocio para volver al chat; no es `phone_number_id` ni el teléfono del paciente. Detalle en [acceso de empresa](docs/acceso-empresa.md#probar-y-conectar).

## Documentación

- [Índice completo](docs/README.md)
- [Arquitectura](docs/architecture.md) · [Flujos WhatsApp](docs/flujos-whatsapp.md) · [Alcance pendiente](docs/alcance-pendiente.md)
- [AWS y Terraform](docs/aws.md) · [E2E por impacto](docs/e2e.md) · [Flujo Git](docs/git-workflow.md)
- [Seguridad y CybOps](SECURITY.md) · [Producto](PRODUCT.md)
- [Guía visual en Archify](docs/archify/README.md)

## Landing

`apps/landing` es Astro y genera un sitio estático en `apps/landing/dist`. Variables de build opcionales: `SITE_URL` (canonical, Open Graph absoluto y sitemap), `PUBLIC_WHATSAPP` (lada + número para los botones «Pruébalo») y `PUBLIC_REPO_URL` (enlaces a la documentación en el pie).
