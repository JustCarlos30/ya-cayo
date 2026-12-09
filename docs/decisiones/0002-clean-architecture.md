# 0002 · Monorepo en capas (Clean Architecture)

- **Estado:** vigente
- **Vista:** [mapa de paquetes](../diagramas/paquetes.svg)

## Decisión

Las dependencias de código apuntan hacia dentro: `domain` no importa nada; `application` usa `domain` y define los puertos; `packages/adapters/*` implementan los puertos (Kapso, pey, CEP, LLM, Mongo); `apps/api` y `apps/worker` son los únicos puntos de composición (`src/main.ts`): leen `config` e inyectan adaptadores.

## Consecuencias

- Un caso de uso se prueba con puertos falsos, sin red ni Docker.
- HTTP, Mongo y SDKs de proveedores no entran en `domain` ni `application`.
- Un paquete nuevo declara su capa en su README y respeta la dirección de dependencias.

## Evidencia

[`apps/api/src/main.ts`](../../apps/api/src/main.ts) · [`apps/worker/src/main.ts`](../../apps/worker/src/main.ts) · [`packages/application/src/index.ts`](../../packages/application/src/index.ts) · `package.json` de cada paquete
