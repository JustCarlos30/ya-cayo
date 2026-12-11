# 6 · Tareas del proyecto

> **En una frase:** el plan se dividió en 12 tareas (YC-01 a YC-12) registradas en Phantom; casi todo el código está hecho y lo que falta es probarlo con dinero y números reales.

Las tareas se crearon en **Phantom** (la herramienta con la que planeamos y verificamos el trabajo) el 27 de noviembre de 2026. Phantom las marca como `ready` (listas) porque no se cerraron dentro de Phantom: el trabajo se entregó con *pull requests* en GitHub. La columna «En el repo» dice lo que de verdad existe hoy.

**Leyenda:** ✅ hecho · 🟡 hecho en código, falta probarlo en real · ⏳ pendiente

## Resumen visual

```mermaid
flowchart LR
    accTitle: Dependencias y estado de las tareas YC-01 a YC-12
    accDescr: La base habilita adaptadores, dominio y persistencia; esos habilitan el flujo completo, la operación y las pruebas; al final, la entrega del hackatón.
    Y1["✅ YC-01<br/>Base"] --> Y3["🟡 YC-03<br/>WhatsApp"]
    Y1 --> Y4["✅ YC-04<br/>Dominio cobros"]
    Y1 --> Y5["✅ YC-05<br/>Base de datos<br/>y worker"]
    Y2["🟡 YC-02<br/>Accesos reales"] --> Y7
    Y4 --> Y6["✅ YC-06<br/>IA + aprobación"]
    Y4 --> Y7["🟡 YC-07<br/>Pagos verificables"]
    Y3 & Y5 & Y6 & Y7 --> Y8["🟡 YC-08<br/>Flujo completo"]
    Y8 --> Y9["✅ YC-09<br/>Alta web"]
    Y8 --> Y10["🟡 YC-10<br/>Operación humana"]
    Y8 --> Y11["✅ YC-11<br/>Pruebas E2E<br/>y seguridad"]
    Y9 & Y10 & Y11 --> Y12["⏳ YC-12<br/>Entrega hackatón"]
```

## Las 12 tareas

| ID | Tarea | Qué significa, en simple | En el repo | ID en Phantom |
| --- | --- | --- | --- | --- |
| YC-01 | Base del monorepo, Docker y convenciones | Los cimientos: estructura del código, contenedores y reglas del equipo | ✅ Monorepo, Docker Compose, CI y convenciones | `task_dc3fb9c9-25c3-4498-bcf7-5bb02e69f687` |
| YC-02 | Accesos y protocolo de pruebas reales | Conseguir las cuentas reales (pey, WhatsApp) y definir cómo probar con dinero sin riesgos | 🟡 Notas de integración y preguntas a proveedores; falta la cuenta CoDi productiva | `task_88687df6-89a9-4db9-b577-8a2f9c288938` |
| YC-03 | WhatsApp (Kapso) y coexistencia | Mandar y recibir mensajes con firma verificada, en el mismo número que ya usa el consultorio | 🟡 Adaptador con firma, botones, audio e imágenes; falta probar la coexistencia en el número real | `task_445b95e8-995f-4cfe-a404-d102ed2d464d` |
| YC-04 | Dominio: acuerdos, propuestas, anticipo y saldo | Las reglas del dinero: qué es un cobro, un anticipo y un pago confirmado | ✅ Cobros con anticipo o total, propuestas que no se pueden alterar | `task_4229403f-e64d-42bf-8a79-55fced307945` |
| YC-05 | Base de datos, filas y worker durable | Que nada se pierda: filas de trabajo y un proceso que sobrevive a reinicios | ✅ Filas con toma exclusiva, borrado automático y aislamiento por consultorio | `task_72eb2a70-7886-43f8-afd4-a3adb9fafd86` |
| YC-06 | IA y autorización de la profesional | La IA entiende y propone; solo la profesional autoriza | ✅ Agente con herramientas de lectura, planes con «Aprobar» y memoria con permiso | `task_9a80b5a9-b004-4d13-a656-3fe82b7836d3` |
| YC-07 | pey y confirmación verificable de pagos | Cobrar con CoDi y comprobar cada pago dos veces | 🟡 Push, QR, aviso firmado y consulta directa; falta el primer pago real | `task_fba738b9-d8f3-4863-8235-e970bb777e73` |
| YC-08 | Flujo completo: acuerdo → anticipo → saldo | De «cóbrale a Valeria» a «¡Ya cayó!» | 🟡 Flujo del paciente completo con simuladores; falta el recorrido real | `task_485ce708-71e4-4d19-8640-2c595e9edc08` |
| YC-09 | Alta web mínima y vinculación segura | Registrarse y entrar sin contraseñas | ✅ Alta por chat con «Sí»; `/acceso`, `/conectar` y `/panel` con enlaces de un uso | `task_2d148d84-9c80-4992-9d1e-27db7a0e49d1` |
| YC-10 | Operación humana, pendientes y avisos | Que la profesional pueda intervenir y reciba avisos confiables | 🟡 Reenvío a la profesional, «¡Ya cayó!» y aprobación de cambios de cita; falta pausar el bot a mano | `task_7a895d04-dbae-4998-8abb-8c22d8dada9d` |
| YC-11 | Pruebas E2E y regresión de seguridad | Recorridos completos automáticos y controles de seguridad | ✅ E2E por impacto, Gitleaks, CodeQL, Trivy y pruebas con Mongo real | `task_fc34a773-98ec-44e0-9753-5b01cceb3ae0` |
| YC-12 | Despliegue, piloto y entrega del hackatón | Publicar, hacer la prueba piloto y entregar | ⏳ AWS y landing publicados; faltan el pago real, el video y la entrega | `task_c48cb53d-20ef-4c23-beaf-d9180c4be00e` |

## Lo que falta para la entrega

1. **Cuenta CoDi productiva** de pey activa (YC-02, YC-07).
2. **Plantillas de WhatsApp aprobadas** `cita_apartar` y `cita_recordatorio` (YC-03, YC-08).
3. **Primer pago real verificado** de punta a punta, con montos y personas autorizadas (YC-08).
4. **Primera conexión real** de Google Calendar (configuración lista el 11 dic 2026).
5. **Video de demo y entrega** (YC-12): ver [guion de la demo](07-demo-hackaton.md).

## Otros registros en Phantom

- **YC-01b · Cierre de la base del monorepo:** completada en Phantom (24 nov 2026).
- **Duplicados cancelados:** el 24 y el 27 de noviembre se cancelaron versiones anteriores de YC-01 a YC-12. Los IDs vigentes son los de la tabla.

Para ver una tarea completa en Phantom: `tasks show` con su ID.

Siguiente: [demo para el hackatón →](07-demo-hackaton.md)
