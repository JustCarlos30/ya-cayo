# @yacayo/adapter-cep

> Valida un XML CEP ya obtenido contra el validador oficial de Banxico. Evidencia adicional, nunca acreditación.

**Capa:** adaptador · **Depende de:** `parse5`, `saxes` (ningún paquete `@yacayo/*`) · **Contrato:** [CEP de Banxico](../../../docs/integraciones/cep.md) · **Decisión:** [0009](../../../docs/decisiones/0009-cep-evidencia-adicional.md)

| Archivo | Qué hace |
| --- | --- |
| [`src/xml.ts`](src/xml.ts) | Parser estricto del perfil `SPEI_Tercero` (CDA tipos 1, 35, 36); cruza atributos con `cadenaCDA`. |
| [`src/banxico.ts`](src/banxico.ts) | Sube un XML al validador HTTPS fijo y lee solo la tabla oficial de resultados. |
| [`src/index.ts`](src/index.ts) | `createCepVerifier` y `CepResult`: `verified_evidence`, `mismatch`, `invalid_seal`, `unsupported_xml`, `unavailable`. |

CLI privado: [`scripts/verify-cep.mjs`](../../../scripts/verify-cep.mjs) (uso en el [contrato](../../../docs/integraciones/cep.md#uso-privado-de-integración)).
