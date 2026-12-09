# Documentación de En Corto

Cada pregunta tiene un diagrama, un doc y el código que lo respalda. Los diagramas son [Archify](diagramas/README.md): el SVG se ve en GitHub y el HTML es interactivo.

| Pregunta | Diagrama | Doc |
| --- | --- | --- |
| ¿Qué hace Mariana por WhatsApp? | [recorrido](diagramas/recorrido.svg) | [Probar por WhatsApp](operacion/pruebas-whatsapp.md) |
| ¿Qué procesos hay y con quién hablan? | [sistema](diagramas/sistema.svg) | [Arquitectura](sistema/arquitectura.md) |
| ¿Cómo dependen los paquetes entre sí? | [paquetes](diagramas/paquetes.svg) | [Arquitectura · Capas](sistema/arquitectura.md#capas) |
| ¿Cómo se convierte «Entrar» en una sesión? | [acceso](diagramas/acceso.svg) | [Acceso](sistema/acceso.md) |
| ¿Qué pasa entre un mensaje y su respuesta? | [mensajería](diagramas/mensajeria.svg) | [Mensajería](sistema/mensajeria.md) |
| ¿Qué guardamos y cómo se aísla? | [datos](diagramas/datos.svg) | [Datos](sistema/datos.md) |
| ¿Qué guarda el asistente y quién lo aprueba? | [asistente](diagramas/asistente.svg) | [ADR 0014](decisiones/0014-asistente-multiaccion.md) · [ADR 0015](decisiones/0015-conexiones-oauth.md) |
| ¿Cómo se cobra y se verifica un pago? | [cobro](diagramas/cobro.svg) · [estados](diagramas/cobro-estados.svg) | [Cobros](sistema/cobros.md) |
| ¿Dónde corre en AWS? | [aws](diagramas/aws.svg) | [AWS y Terraform](operacion/aws.md) |
| ¿Qué corre en cada PR? | [ci](diagramas/ci.svg) | [Git y CI](operacion/git-y-ci.md) · [SECURITY](../SECURITY.md) |
| ¿Qué E2E corre cada cambio? | [e2e](diagramas/e2e.svg) | [E2E](operacion/e2e.md) |

## Más

- **Producto y alcance:** [PRODUCT](../PRODUCT.md) · [Alcance](alcance.md) (implementado, pendiente y preguntas abiertas)
- **Decisiones:** [ADRs](decisiones/README.md) · [Deuda de arquitectura](sistema/deuda.md) (reglas por mover de capa)
- **Integraciones:** [Kapso](integraciones/kapso.md) · [pey](integraciones/pey.md) · [CEP de Banxico](integraciones/cep.md) · [Google Calendar](integraciones/google.md)
- **Paquetes:** cada app y paquete tiene su README; el mapa está en el [README raíz](../README.md#estructura).

## Estructura

```text
docs/
  alcance.md        Implementado, pendiente y preguntas abiertas
  decisiones/       ADRs vigentes con evidencia
  diagramas/        Specs Archify (*.TIPO.json), HTML interactivo y SVG
  integraciones/    Contratos de Kapso, pey, CEP y Google
  operacion/        E2E, AWS, Git y CI, pruebas por WhatsApp
  sistema/          Arquitectura, deuda, acceso, mensajería, datos y cobros
```

Reglas ([0013](decisiones/0013-documentacion-con-diagramas.md)): un hogar por hecho, diagrama con `sources` al código y `pnpm docs:check` en verde.
