# 0003 · Acceso por enlace de un uso y grant capturado al recibir

- **Estado:** vigente
- **Vista:** [secuencia de acceso](../diagramas/acceso.svg)

## Decisión

`Entrar` (texto firmado reciente de un número preautorizado) emite un enlace aleatorio de un uso, válido 10 minutos, que se canjea con clic por una sesión de hasta 8 horas. Cada comando guarda el grant vigente **en el momento de recibirlo**; sin grant se guarda `grantId: null` y el worker solo invita a escribir `Entrar` y repetir. Un login posterior nunca autoriza un comando anterior. El worker revalida operadora, ámbito y grant antes de cada efecto y antes de devolver datos.

## Consecuencias

- En Mongo solo hay hashes de enlaces y sesiones.
- `Salir` y el logout web revocan todas las sesiones de la operadora en la empresa y modo.
- Revocar no deshace efectos ya realizados.

## Evidencia

[`packages/application/src/ports/business-auth-store.ts`](../../packages/application/src/ports/business-auth-store.ts) · [`packages/application/src/use-cases/process-next-operator-command.ts`](../../packages/application/src/use-cases/process-next-operator-command.ts) · [`packages/adapters/mongo/src/operator-chat/store.ts`](../../packages/adapters/mongo/src/operator-chat/store.ts) · [`packages/adapters/mongo/src/business-access/store.ts`](../../packages/adapters/mongo/src/business-access/store.ts)
