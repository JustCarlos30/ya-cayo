# Yacayo

**Decisión de producto:** la empresa opera por WhatsApp; la web solo autentica. La operadora preautorizada escribe **Entrar → abre la web → pulsa Entrar → vuelve al chat → Ayuda → Uso → Recordatorio → Confirmación → Última respuesta → Salir**. Espera el resultado de cada paso. «Confirmo» del paciente registra una respuesta; no acredita un pago ni autoriza un cobro CoDi.

La web ofrece `/acceso` y sus recursos, `POST /auth/exchange`, `GET /auth/me` y `POST /auth/logout`. En empresa, `/empresa/uso`, `/templates`, `/template-tests` y `/test-chat/replies/latest` no son rutas operativas, **incluso con cookie**. `/health` y `/webhooks/kapso` son interfaces técnicas. Solo el laboratorio `preview` sin empresa conserva diagnósticos HTTP. Las cookies nunca se copian a WhatsApp.

`BUSINESS_CHAT_PHONE` es opcional: teléfono público internacional del negocio para volver al chat; no es `phone_number_id` ni el teléfono del paciente. Sin enlace, vuelve manualmente a la conversación; consulta el detalle actual en [acceso de empresa](docs/acceso-empresa.md#probar-y-conectar).

Monorepo TypeScript pnpm/Turbo, API + worker + MongoDB. La base YC-01 partió de un taller con anticipo y saldo; ese relato es histórico.

**[Guía visual en Archify](docs/archify/README.md)** · [Recorrido de Mariana](docs/archify/mariana.svg) · [Mapa técnico](docs/archify/sistema.svg).

- Arquitectura: [docs/architecture.md](docs/architecture.md); roadmap: [docs/roadmap.md](docs/roadmap.md); flujo Git: [docs/git-workflow.md](docs/git-workflow.md).
- Hackatón En Corto (consultorio): [dudas del plan, respuestas de las integraciones y decisiones para la demo](docs/dudas-hackaton.md).
- Primera prueba ejecutable: [ver las dos plantillas y enviarlas a un solo chat](docs/prueba-plantillas.md).
- [Acceso de empresa por WhatsApp](docs/acceso-empresa.md) y [estándar de modelos, índices y seguridad](docs/modelos.md).
- [E2E por impacto](docs/e2e.md): `pnpm e2e:plan` explica qué recorridos selecciona el diff; `pnpm e2e` los ejecuta.
- [CybOps: controles del PR, cuota de acceso y respuesta a incidentes](SECURITY.md).
- [GCP y Terraform: Cloud Run, Atlas, red, monitoreo y despliegues](docs/gcp.md).
- [Alcance implementado y pendiente](docs/alcance-pendiente.md) · [Validador de XML CEP](docs/integrations/cep.md#implementación-disponible).

Desde la raíz, demo sintética CLI sin credenciales de proveedores (Node ≥20, pnpm 9 y Docker Compose):

```sh
pnpm e2e --all
```

El runner usa un solo stack aislado para acceso, plantillas y respuestas, simula WhatsApp firmado en `preview` y lo elimina al terminar. No acredita envíos reales. Para probar un único chat real sin portal, sigue [la guía de plantillas](docs/prueba-plantillas.md). Una orden sin grant solo invita a escribir «Entrar» y repetir la solicitud en el chat después del login; nunca se ejecuta retroactivamente.

Comandos: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm docs:check`.

Los flujos operativos y la prueba sintética completa están en [Flujos WhatsApp](docs/flujos-whatsapp.md).
