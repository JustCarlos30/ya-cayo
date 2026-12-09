# 0009 · El CEP es evidencia adicional, no acreditación

- **Estado:** vigente
- **Vista:** [CEP de Banxico](../integraciones/cep.md)

## Decisión

La operadora envía el XML como documento con pie `CEP <id>`. Solo se coteja contra un cobro ya `verified`; los datos esperados salen del evento firmado de pey y de la configuración del servidor, nunca del propio comprobante. El sello lo valida el validador oficial de Banxico.

## Consecuencias

- `cdaSha256` único impide reutilizar una cadena firmada en otro cobro.
- `claveRastreo` no está en la cadena firmada: `trackingKeyAuthenticated: false`.
- No hay descarga automática ni evasión de CAPTCHA; la indisponibilidad de Banxico no revoca un pago verificado.

## Evidencia

[`packages/adapters/cep/src/xml.ts`](../../packages/adapters/cep/src/xml.ts) · [`packages/adapters/cep/src/banxico.ts`](../../packages/adapters/cep/src/banxico.ts) · [`apps/worker/src/payments/cep-evidence.ts`](../../apps/worker/src/payments/cep-evidence.ts)
