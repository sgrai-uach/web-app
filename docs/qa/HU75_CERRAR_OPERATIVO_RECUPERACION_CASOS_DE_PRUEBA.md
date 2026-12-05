# Auditoría Técnica y Casos de Prueba — HU-[75]: Cerrar Operativo de Recuperación (`sgrai-pwa`)

## 1. Resumen Ejecutivo

| Atributo | Detalle |
|---|---|
| **Historia de Usuario** | **HU-[75]** — Cerrar Operativo de Recuperación (Módulo de Terreno — Patrulla Verificadora) |
| **Repositorio Auditado** | `sgrai-pwa` (`web-app`) |
| **Rama Evaluada** | `feature/H75-cerrar-operativo-recuperacion` |
| **Sincronización Base** | `chore(merge): sincronizar origin/develop (HU-33) y regenerar tipos OpenAPI` / `fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs` |
| **Desarrollador Asignado** | `zetastormy` |
| **Ciclo de Auditoría** | Ejecución inicial: `30/11/2026 13:15` \| Re-Test 1: `02/12/2026 18:10` \| Re-Test Final: `05/12/2026 19:54` |
| **Dictamen Técnico Final** | **APROBADO** (`0` defectos abiertos; conformidad integral de código, pruebas, contratos OpenAPI y documentación) |

### Alcance Arquitectónico Verificado

En conformidad con la separación de responsabilidades de SGRAI, los Criterios de Aceptación de cierre administrativo definitivo por parte del **Encargado** (`POST /api/eventos-atp/recuperacion/{id}/cerrar`, actualización atómica de `recuperacion.estado = 'COMPLETADA'`, devolución transaccional de `recurso.cantidad_en_uso` y transición de patrullas en PostgreSQL) residen en `sgrai-web` y `sgrai-api`.

En `sgrai-pwa`, el alcance implementado para **HU-[75]** corresponde a la contraparte operativa de **Patrulla Verificadora**:

1. Recepción, listado, visualización y aceptación de misiones `tipoMision = 'RECUPERACION'` manteniendo estado de patrulla `EN_RECUPERACION` y excluyendo formularios de triage/priorización de incidentes.
2. Formulario y modal de confirmación de **Cierre de Operativo en Terreno** (`RecuperacionMisionEstadoCard`, `RecuperacionReporteCierreCard` y `reporteRecuperacionService.ts`), con registro de consumos por recurso, bloqueo de activos individuales (`esIndividual`), validación Zod previa y encolado Offline-First en IndexedDB (`REPORTAR_CIERRE_RECUPERACION`).
3. Escucha en tiempo real del evento Socket.io `recuperacion:actualizada` (`useTerrenoSocket.ts`), reconciliación optimista ante recargas (`misionesService.ts`), sincronización diferida y manejo reactivo de errores `sgrai:sync-error` (`useConnectivity.ts` y `RecuperacionReporteCierreCard.tsx`).

### Resultados de Verificación (Re-Test Final — `05/12/2026`)

| Verificación | Resultado Obtenido |
|---|---|
| **Suite Completa Vitest (`npm test`)** | **76/76 archivos aprobados (`456/456` tests)** en `29.37s` (`exit code 0`) |
| **Suites Relacionadas HU-75 y Conectividad (`9` archivos)** | **9/9 archivos aprobados (`102/102` tests)** en `2.62s` |
| **Suites Focalizadas Recuperación y Socket.io (`5` archivos)** | **5/5 archivos aprobados (`22/22` tests)** en `1.73s` |
| **Filtro Puntual `REPORTAR_CIERRE_RECUPERACION` (`useConnectivity.test.ts`)** | **2/2 tests activos aprobados** (`18` omitidos por filtro), **0 errores en `stderr`** |
| **Filtro Puntual `REPORTAR_CIERRE_RECUPERACION \| BUG-H75-PWA-08` (`3` archivos)** | **5/5 tests activos aprobados** (`58` omitidos por filtro) en `1.50s` |
| **Análisis Estático ESLint (`npm run lint`)** | **0 errores, 0 advertencias** (`exit code 0`) |
| **Verificación de Tipos TypeScript (`npx tsc --noEmit`)** | **0 errores** (`exit code 0`) |
| **Build de Producción (`npm run build`)** | **Compilación y prerenderizado exitosos (`8/8` rutas)** (`exit code 0`) |
| **UI/UX Terreno, Fuentes e Higiene de Código** | `0` emojis, `0` usos de `next/font/google`, `0` usos de `any` nuevo, `0` usos de `--color-border`, `border-radius: var(--radius-none, 0px)` |
| **Total Defectos / Casos Consolidados** | `9` defectos (`BUG-H75-PWA-01`..`09`): **9 Aprobados / 0 Abiertos** \| `20` casos de prueba (`CP-H75-PWA-01`..`20`): **20 Aprobados** |

---

## 2. Registro Técnico de Defectos

| ID Defecto | Severidad | Archivo(s) Afectado(s) | Descripción del Hallazgo Inicial / Observado | Resolución Verificada en Re-Test | Estado | Commit de Resolución |
|---|---|---|---|---|---|---|
| `BUG-H75-PWA-01` | Crítica | `PatrullaRecuperacion.test.tsx`, `reporteRecuperacionService.test.ts`, `useConnectivity.test.ts` | Desfase de suite tras refactor de `RecuperacionMisionEstadoCard` y ausencia de cobertura unitaria dedicada para `reporteRecuperacionService.ts` y `REPORTAR_CIERRE_RECUPERACION`. | Suites reparadas y ampliadas con cobertura unitaria/integración (`456/456` verdes al Re-Test Final). | **APROBADO** (`02/12/2026`, vigente `05/12/2026`) | `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` |
| `BUG-H75-PWA-02` | Alta | `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`, `src/schemas/reporteRecuperacion.ts`, `src/services/reporteRecuperacionService.ts`, `src/components/misiones/RecuperacionReporteCierreCard.tsx` | Carencia de guarda RBAC (`reportes:crear`) en UI de cierre de recuperación, validación Zod previa a IndexedDB y resincronización reactiva de inputs ante cambios de misión. | Implementado bloqueo por `tienePermiso('reportes:crear')`, validación Zod previa a `offlineQueue`, y `useEffect` + edición vaciable en `RecuperacionReporteCierreCard`. | **APROBADO** (`02/12/2026`, vigente `05/12/2026`) | `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` |
| `BUG-H75-PWA-03` | Alta | `src/services/misionesService.ts`, `src/lib/offline/offlineQueue.ts`, `src/hooks/useConnectivity.ts`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` | Riesgo de pérdida optimista ante `GET /api/misiones/{id}`, estado incorrecto al aceptar offline `RECUPERACION`, falta de rollback en `useConnectivity` y actualización del badge de pendientes. | Preservación de reporte optimista, `resolverEstadoPatrullaPorTipo`, reconciliación/rollback en `useConnectivity` e invocación de `actualizarPendientes()`. | **APROBADO** (`02/12/2026`, vigente `05/12/2026`) | `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` |
| `BUG-H75-PWA-04` | Alta | `src/hooks/useTerrenoSocket.ts`, `src/hooks/__tests__/useTerrenoSocket.test.ts`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` | Falta de suscripción WebSocket a `recuperacion:actualizada`, control concurrente de refrescos y riesgo de toasts duplicados o falsos positivos con `mision === null`. | Suscripción a `recuperacion:actualizada` con filtrado por `misionId`, bloqueo concurrente y pruebas dedicadas en `useTerrenoSocket.test.ts`. | **APROBADO** (`02/12/2026`, vigente `05/12/2026`) | `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` |
| `BUG-H75-PWA-05` | Media | `src/types/api-generated.d.ts`, `src/types/offline.ts`, `src/services/misionesService.ts` | Desalineación con el esquema OpenAPI de `sgrai-api` para `recuperacion`, `esIndividual`, `fechaCierre` y `ReportarCierreRecuperacionResponse`. | `api-generated.d.ts` regenerado desde OpenAPI y tipos en `offline.ts` / `misionesService.ts` derivados sin casts inseguros. | **APROBADO** (`02/12/2026`, vigente `05/12/2026`) | `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` |
| `BUG-H75-PWA-06` | Media | `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md`, `docs/api/contratos-terreno.md`, `RecuperacionMisionEstadoCard.module.css`, `RecuperacionReporteCierreCard.module.css` | Token CSS inexistente (`--color-border`), clases huérfanas, enlace no relativo en `contratos-terreno.md` y documentación incompleta del formulario de cierre. | CSS normalizado con `--radius-none: 0px`, retiro de `--color-border` y clases huérfanas, y actualización documental base. | **APROBADO** (`02/12/2026`, vigente `05/12/2026`) | `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` |
| `BUG-H75-PWA-07` | Media | `src/hooks/__tests__/useConnectivity.test.ts:1171-1274`, `src/services/__tests__/reporteRecuperacionService.test.ts:74-113` | En Re-Test 1 (`02/12/2026`), `useConnectivity.test.ts:1233` emitía `AssertionError: expected true to be false` en `stderr` al fallar con respuesta legacy; y `reporteRecuperacionService.test.ts:75` usaba mock `{ exito, mensaje } as unknown as never`. | Mocks alineados a `ReportarCierreRecuperacionResponse` (`{ message, data: { ..., hito } }`), `useConnectivity.test.ts:1246` verifica `expect(ok).toBe(true)`, `outboxSyncedSpy` y ausencia de `warnSpy` con **0 errores en `stderr`**; `reporteRecuperacionService.test.ts` tipado con `components['schemas']['ReportarCierreRecuperacionResponse']` sin casts `as unknown as never`. | **APROBADO** (`05/12/2026 19:54`) | `fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs` |
| `BUG-H75-PWA-08` | Alta | `src/components/misiones/RecuperacionReporteCierreCard.tsx:99-193`, `src/services/misionesService.ts:964-970`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:282-289,521-525` | Ningún componente escuchaba `sgrai:sync-error` para `REPORTAR_CIERRE_RECUPERACION`; `obtenerDetalleMision` sobrescribía `datosBaseMision.recuperacion` al preservar optimismo; `page.tsx` mostraba mensaje offline erróneo antes de reportar cierre; y `RecuperacionReporteCierreCard.tsx` mezclaba activos `esIndividual` en totales del modal / fallback de resumen. | `RecuperacionReporteCierreCard` escucha `sgrai:sync-error` mostrando alerta y `toastRef.current?.showError(...)`, excluye `esIndividual` de `totales` y usa fallback `0` con etiqueta `Activo individual`; `misionesService.ts:964-970` fusiona preservando `datosBaseMision.recuperacion`; `page.tsx:521-525` condiciona `mensajeOffline` a `esRecuperacion && tieneReporteRecuperacion`. Regresiones cubiertas en 3 suites. | **APROBADO** (`05/12/2026 19:54`) | `fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs` |
| `BUG-H75-PWA-09` | Media | `docs/api/contratos-terreno.md:487-519`, `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md:44-49` | `contratos-terreno.md` documentaba respuesta 200 con `"exito"` y `"mensaje"` omitiendo `"message"` y `"data.hito"`; manual H75 omitía captura GPS opcional y mantenía `"seguimiento pasivo"`. | Sección 5.1 de `contratos-terreno.md` alineada a `"message"` y `"data.hito"` de `ReportarCierreRecuperacionResponse`; Sección 4 del manual H75 documenta GPS opcional en `reportarCierreRecuperacionTerreno` y corrige texto a `"seguimiento y reporte de cierre"`. | **APROBADO** (`05/12/2026 19:54`) | `fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs` |

---

## 3. Matriz Consolidada de Casos de Prueba y Defectos (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H75-PWA-01 | Ejecución de suite PatrullaRecuperacion.test.tsx y cobertura unitaria de reporteRecuperacionService.ts / useConnectivity.ts | Funcional / Unitaria / Regresión | Integración / Unitaria | Crítica | Rama feature/H75-cerrar-operativo-recuperacion con RecuperacionMisionEstadoCard refactorizado | Comandos npm test y ejecución de las suites H75/sync en Vitest | 100% de pruebas en verde (exit code 0) y pruebas unitarias dedicadas para reporteRecuperacionService.ts y REPORTAR_CIERRE_RECUPERACION en useConnectivity | En Re-Test 1 aprobó 74/74 archivos (421/421 tests); en Re-Test Final aprueba 76/76 archivos (456/456 tests en 29.37s) con exit code 0 | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-02 | Validación RBAC (reportes:crear) en detalle de recuperación, esquema Zod previo a IndexedDB y sincronización reactiva de consumos | Seguridad / RBAC / Validación | Integración / Unitaria | Alta | Operador patrulla autenticado sin permiso reportes:crear o envío con consumos inválidos / activos esIndividual | Inspección y pruebas de page.tsx, reporteRecuperacion.ts, reporteRecuperacionService.ts y RecuperacionReporteCierreCard.tsx | Formulario bloqueado sin reportes:crear; payload validado con Zod antes de encolar en outbox; inputs resincronizados ante cambios de misión | PatrullaRecuperacion.test.tsx verifica bloqueo sin reportes:crear; reporteRecuperacionService.test.ts (4/4) valida rechazo 400 previo a API; RecuperacionReporteCierreCard.test.tsx verifica useEffect e input vaciable | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-03 | Integridad Offline-First en obtenerDetalleMision, aceptación offline de RECUPERACION, reconciliación en useConnectivity y ConnectionStatusBadge | Offline-First / Resiliencia / ICS | Integración | Alta | Dispositivo sin cobertura celular ejecutando aceptación o reporte de cierre de recuperación | misionesService.ts, offlineQueue.ts, useConnectivity.ts y page.tsx con simulación navigator.onLine = false | Reporte offline preservado ante GET /api/misiones/{id}; aceptación offline fija EN_RECUPERACION sin estadoIncidente; useConnectivity sincroniza reportadoPor o revierte ante 4xx; actualizarPendientes() invocado | Preservación optimista, resolverEstadoPatrullaPorTipo en aceptación offline, rollback de reporte optimista y llamada a actualizarPendientes() verificados en código y suites verdes | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-04 | Escucha WebSocket de recuperacion:actualizada en useTerrenoSocket.ts y control de concurrencia / falsos positivos de toast en PatrullaDetailPage | Tiempo Real / Concurrencia | Integración | Alta | Patrulla suscrita a patrulla:{id} viendo detalle de misión RECUPERACION al recibir eventos simultáneos de cierre | useTerrenoSocket.ts, useTerrenoSocket.test.ts y page.tsx ante evento socket recuperacion:actualizada | Suscripción activa a recuperacion:actualizada; filtrado por misionId; guarda concurrente evitando doble GET/doble toast y cero falsos positivos con mision === null | useTerrenoSocket.test.ts (7/7 en Re-Test Final, 37ms) valida suscripción recuperacion:actualizada; page.tsx protege concurrencia de refrescos y toasts | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-05 | Sincronización íntegra del contrato api-generated.d.ts con OpenAPI de sgrai-api y derivación de tipos en servicios/offline | Contrato / Tipado | Estática / Integración | Media | Contrato src/types/api-generated.d.ts regenerado frente a misionesService.ts y offline.ts | Inspección de api-generated.d.ts, offline.ts y misionesService.ts junto a npx tsc --noEmit | api-generated.d.ts regenerado incluyendo recuperacion y esIndividual en GET /api/misiones/{id} y fechaCierre en listado; cero casts inseguros en d.recuperacion; tipos derivados desde paths/schemas | api-generated.d.ts regenerado (resincronizado además con HU-33); offline.ts y misionesService.ts consumen tipos derivados sin casts inseguros; tsc --noEmit finaliza con 0 errores | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-06 | Alineación base de manual H75 / contratos-terreno.md con formulario de cierre y cumplimiento de tokens CSS (--radius-none) | Documentación / UI CSS | Documentación / Estática | Media | Archivos docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md, docs/api/contratos-terreno.md y módulos CSS de Recuperacion* | Verificación grep de --color-border y border-radius, revisión estructural de docs y CSS Modules | Cero usos de --color-border; border-radius: var(--radius-none, 0px); sin clases huérfanas; ruta relativa en contratos-terreno.md y sección de formulario de cierre en manual y contrato | 0 usos de --color-border, border-radius: var(--radius-none, 0px) en ambas hojas CSS y secciones operativas incorporadas | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-07 | Integridad de aserción en useConnectivity.test.ts ante 409 en REPORTAR_CIERRE_RECUPERACION y fidelidad OpenAPI en mocks de reporteRecuperacionService.test.ts | Unitaria / Contrato | Unitaria | Media | Suites useConnectivity.test.ts y reporteRecuperacionService.test.ts tras commit de corrección H75 | npx vitest run src/hooks/__tests__/useConnectivity.test.ts -t REPORTAR_CIERRE_RECUPERACION e inspección de useConnectivity.test.ts:1171-1274 y reporteRecuperacionService.test.ts:74-113 | Cero AssertionError en stderr, expect(ok).toBe(true), despacho único de sgrai:outbox-synced, warnSpy sin llamadas y mocks alineados a ReportarCierreRecuperacionResponse (message y data.hito) sin as unknown as never | useConnectivity.test.ts aprueba 2/2 casos filtrados en 26ms con 0 mensajes en stderr y expect(ok).toBe(true); reporteRecuperacionService.test.ts aprueba 4/4 casos en 9ms usando components[schemas][ReportarCierreRecuperacionResponse] sin casts inseguros | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs |
| BUG-H75-PWA-08 | Consumidor visual de sgrai:sync-error en cierre de recuperación, preservación de d.recuperacion bajo mantenerOptimista, mensaje offline y exclusión de esIndividual | Offline-First / UI / Integridad | Integración | Alta | Rechazo 409/4xx en sincronización offline de REPORTAR_CIERRE_RECUPERACION o misión con activos esIndividual: true | Inspección de RecuperacionReporteCierreCard.tsx:99-193, misionesService.ts:964-970, page.tsx:282-289,521-525 y filtro REPORTAR_CIERRE_RECUPERACION / BUG-H75-PWA-08 en Vitest | Alerta/toast visible al recibir sgrai:sync-error; obtenerDetalleMision preserva datosBaseMision.recuperacion junto con reporte optimista; mensajeOffline solo si hay reportePatrulla; esIndividual excluido de totales consumibles y con fallback 0 | RecuperacionReporteCierreCard.tsx, misionesService.ts y page.tsx implementan todas las correcciones; 5/5 pruebas de regresión dirigidas (RecuperacionReporteCierreCard.test.tsx 6/6, misionesService.test.ts 37/37, PatrullaRecuperacion.test.tsx 3/3) aprobadas | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs |
| BUG-H75-PWA-09 | Homologación de respuesta 200 OK (message y data.hito) en docs/api/contratos-terreno.md y actualización de uso GPS en H75-cierre-operativo-recuperacion-patrulla.md | Documentación / Contrato | Documentación | Media | Archivos docs/api/contratos-terreno.md y docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md frente a api-generated.d.ts | Comparación de contratos-terreno.md:487-519 vs ReportarCierreRecuperacionResponse y H75-cierre-operativo-recuperacion-patrulla.md:44-49 vs reporteRecuperacionService.ts | Contrato 200 OK documenta message y data.hito conforme a api-generated.d.ts; manual H75 documenta GPS opcional en el envío de cierre y reemplaza referencia a seguimiento pasivo | contratos-terreno.md:487-519 documenta message y data.hito exactos; manual H75:45,49 especifica envío de reporte de cierre en reportarCierreRecuperacionTerreno y captura GPS opcional | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs |
| CP-H75-PWA-01 | Preservación de tipoMision y fechaCierre en MisionLocal, sincronizarMisiones y obtenerDetalleMision | Funcional / Unitaria | Unitaria | Alta | misionesService.ts consumiendo respuestas de GET /api/misiones y GET /api/misiones/{id} | Respuestas mock con tipoMision: RECUPERACION y fechaCierre: 2026-11-20T16:30:00Z | MisionLocal persiste tipoMision, fechaCierre y datosAdicionales.tipoMision en IndexedDB sin truncar valores | Verificado en misionesService.ts y suite misionesService.test.ts (37/37 aprobadas en 49ms) | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(misiones): preservar tipoMision y fechaCierre en MisionLocal y misionesService (H75) |
| CP-H75-PWA-02 | Aceptación online de misión RECUPERACION manteniendo estadoPatrulla = EN_RECUPERACION sin forzar estadoIncidente | Funcional / ICS | Unitaria | Alta | Misión RECUPERACION en estado DESPACHADA sin incidente asociado (incidenteId vacío) y conexión activa | POST /api/misiones/mis-rec-01/aceptar con incidente: null, patrulla.estado: EN_RECUPERACION, HTTP 200 | resultado.mision.estado === EN_CURSO, estadoPatrulla === EN_RECUPERACION y estadoIncidente === undefined | misionesService.test.ts (37/37 aprobadas en 49ms) verifica transición ICS exacta para RECUPERACION | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa |
| CP-H75-PWA-03 | Renderizado de chip Recuperación operativa y actualización automática al recibir sgrai:mision-sincronizada en bandeja de patrulla | Funcional / Tiempo Real | Componentes | Alta | PatrullaMisionesPage montado con useAuth patrulla activa y sincronizarMisiones mockeado | Misión MIS-REC-001 (RECUPERACION, EN_CURSO -> COMPLETADA) + CustomEvent(sgrai:mision-sincronizada) | Muestra chip Recuperación operativa en MisionCard y actualiza estado a Finalizada al recibir evento de sincronización | PatrullaMisionesPage.test.tsx aprueba 6/6 casos en 252ms validando chip y transición a Finalizada | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-04 | Aceptación de misión RECUPERACION desde detalle mostrando textos operativos de recuperación y vista En Trayecto / Recuperación | Funcional / UI | Componentes | Alta | PatrullaMisionDetailPage con misión RECUPERACION en estado DESPACHADA y permiso misiones:terreno:verificar | Clic en botón Aceptar Misión con mock aceptarMisionPatrulla devolviendo EN_CURSO y EN_RECUPERACION | Despliega descripción específica de recuperación antes de aceptar y transiciona a En Trayecto / Recuperación con patrulla En recuperación | PatrullaDetailPage.test.tsx aprueba 17/17 casos en 588ms, incluyendo flujo de aceptación RECUPERACION | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa |
| CP-H75-PWA-05 | Renderizado de RecuperacionMisionEstadoCard en estado EN_CURSO exponiendo el formulario de cierre en terreno | UI / Componentes | Componentes | Alta | Misión RECUPERACION en estado EN_CURSO pasada a RecuperacionMisionEstadoCard | Prop mision (MIS-REC-101, estado: EN_CURSO, tipoMision: RECUPERACION) | Renderiza recuperacion-reporte-cierre-card, título Cierre de Operativo en Terreno, chip En ejecución y botón Enviar Reporte de Cierre | RecuperacionMisionEstadoCard.test.tsx aprueba caso 1/2 (2/2 en 130ms) | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts |
| CP-H75-PWA-06 | Renderizado de RecuperacionMisionEstadoCard en estado COMPLETADA confirmando cierre formal, fecha de cierre y disponibilidad | UI / Componentes | Componentes | Alta | Misión RECUPERACION en estado COMPLETADA con fechaCierre informada | Prop mision (estado: COMPLETADA, fechaCierre: 2026-11-20T16:30:00Z) | Muestra recuperacion-concluida-resumen, chip Finalizada, Disponible para nueva asignación, fecha de cierre formateada y banner de confirmación | RecuperacionMisionEstadoCard.test.tsx aprueba caso 2/2 (2/2 en 130ms) | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-07 | Validación de resumen mínimo de 10 caracteres, apertura de modal de confirmación, cálculo de remanente y envío en RecuperacionReporteCierreCard | Funcional / UI | Componentes | Alta | RecuperacionReporteCierreCard montado con Planchas de Zinc (cantidadAsignada: 20) y Camioneta 4x4 (esIndividual: true) | Resumen corto -> resumen válido (>=10 chars) + consumo 15 -> confirmación en ModalConfirmacionCierreRecuperacion | Rechaza resumen <10 chars; abre modal calculando remanente 5 un.; invoca reportarCierreRecuperacionTerreno y dispara onReporteEnviado | RecuperacionReporteCierreCard.test.tsx aprueba 6/6 casos en 269ms | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-08 | Bloqueo en 0 de activos individuales (esIndividual: true) y edición vaciable de consumibles en RecuperacionReporteCierreCard | Funcional / UX Terreno | Componentes | Alta | RecuperacionReporteCierreCard montado con recurso consumible y activo individual Camioneta 4x4 | Inspección de input Consumido de Camioneta 4x4 y cambio de Consumido de Planchas de Zinc de 20 a vacío y luego 15 | Activo individual deshabilitado en 0 con etiqueta Activo individual (se reintegra íntegro); input consumible admite vacío durante edición sin forzar 0 | RecuperacionReporteCierreCard.test.tsx aprueba caso de bloqueo y edición vaciable (6/6 en 269ms) | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-09 | Exclusión de formularios de triage de incidentes en detalle de misiones de tipo RECUPERACION | Funcional / Regla ICS | Componentes | Alta | PatrullaMisionDetailPage con mision.tipoMision === RECUPERACION en EN_CURSO o COMPLETADA | Evaluación de mostrarFormulariosTecnicos para RECUPERACION en PatrullaMisionDetailPage | No monta formularios-reporte-tecnico (categorización, prioridad ni informe de verificación de incidentes) | PatrullaRecuperacion.test.tsx (3/3 en 204ms) confirma ausencia de formularios-reporte-tecnico y transición a Finalizada | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-10 | Sincronización reactiva de pantalla de inicio ante sgrai:mision-sincronizada para patrulla activa con misión RECUPERACION | Integración / UI | Componentes | Media | Componentes de inicio montados para patrulla activa | Ejecución de suite global incluyendo TerrenoHomePage.test.tsx | Refresca métricas y lista de misiones en atención sin excluir RECUPERACION | Aprobado dentro de suite global Vitest (76/76 archivos, 456/456 tests en 29.37s) | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-11 | Separación arquitectónica de roles: ausencia de vistas del rol ENCARGADO o cierres administrativos en sgrai-pwa | Seguridad / Arquitectura | Estática | Alta | Repositorio sgrai-pwa (web-app) auditado en rama feature/H75-cerrar-operativo-recuperacion | Inspección de rutas generadas por npm run build (8/8) y alcance funcional de patrulla/cuadrilla | Cero vistas de ENCARGADO y ninguna llamada directa desde sgrai-pwa a POST /api/eventos-atp/recuperacion/{id}/cerrar | Confirmado en rutas App Router (/, /login, /perfil, /patrulla/misiones, /patrulla/misiones/[id], /cuadrilla/misiones, /cuadrilla/misiones/[id]); cierre formal delegado a sgrai-web/sgrai-api | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-12 | Análisis estático ESLint (npm run lint) y verificación estricta de tipos TypeScript (npx tsc --noEmit) | Estática / Calidad | Estática | Media | Dependencias instaladas en web-app sobre HEAD actual de rama H75 | Comandos npm run lint y npx tsc --noEmit | Exit code 0, cero errores/advertencias de ESLint y cero errores de compilación TypeScript | Ambos comandos finalizaron con exit code 0, 0 errores y 0 advertencias en Re-Test Final | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-13 | Compilación productiva Next.js 16.3.4 (npm run build) y generación de rutas estáticas y dinámicas | Compilación / Build | Sistema | Alta | Código fuente completo en feature/H75-cerrar-operativo-recuperacion | Comando npm run build (next build --webpack) | Compilación exitosa, validación TS verde y prerenderizado completo de rutas (8/8) con exit code 0 | Compiled successfully in 4.5s, Finished TypeScript in 4.2s, Generating static pages (8/8) in 560ms, exit code 0 | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-14 | Estándares UI/UX de terreno: cero emojis, uso exclusivo de lucide-react, border-radius 0px y prohibición de next/font/google y any | UI / UX / Accesibilidad | Estática | Media | Archivos .ts, .tsx, .css y docs H75 auditados en HEAD | Escaneo de emojis en 6 archivos clave, grep de next/font/google, grep de border-radius, grep de --color-border y grep de any nuevo en git diff | 0 emojis, 0 imports next/font/google, 0 usos de --color-border, 0 usos nuevos de any y border-radius: var(--radius-none, 0px) | Todos los controles estáticos retornaron 0 incidencias y border-radius: var(--radius-none, 0px) en RecuperacionMisionEstadoCard.module.css:14 y RecuperacionReporteCierreCard.module.css:7,55,90 | APROBADO | 30/11/2026 13:15 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-15 | Bloqueo en UI del formulario de cierre de recuperación cuando el operador carece del permiso reportes:crear | Seguridad / RBAC | Componentes | Alta | PatrullaMisionDetailPage con usuario PATRULLA_VERIFICADORA cuyo tienePermiso(reportes:crear) retorna false | Renderizado de PatrullaMisionDetailPage con misión RECUPERACION en curso sin permiso reportes:crear | Deshabilita textarea Resumen de cierre en terreno y botón Enviar Reporte de Cierre | PatrullaRecuperacion.test.tsx (3/3 en 204ms) verifica atributos disabled en ambos controles | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-16 | Validación previa de stock, activos individuales (esIndividual), encolado offline y propagación de error 409 en reportarCierreRecuperacionTerreno | Funcional / Offline / Servicio | Unitaria | Alta | reporteRecuperacionService.ts con reportarCierreRecuperacionSchema y mocks de apiClient.POST / offlineQueue | Consumo 1 sobre esIndividual, consumo excesivo sobre asignado, modo navigator.onLine = false y respuesta 409 | Rechaza con MisionServiceError(400) sin llamar API ante excesos/individuales; encola REPORTAR_CIERRE_RECUPERACION offline; propaga MisionServiceError(409) | reporteRecuperacionService.test.ts aprueba 4/4 casos en 9ms | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-17 | Reconciliación exitosa (200 OK) y rollback (409) de acción REPORTAR_CIERRE_RECUPERACION en outbox | Offline-First / Sync | Unitaria / Integración | Alta | useConnectivity con acción REPORTAR_CIERRE_RECUPERACION encolada y respuestas HTTP 200 OK y 409 Conflict | Filtro REPORTAR_CIERRE_RECUPERACION en src/hooks/__tests__/useConnectivity.test.ts | En 200 OK actualiza reportePatrulla en IndexedDB; en 409 revierte reporte optimista, emite sgrai:sync-error, retorna true y limpia outbox sin AssertionError | useConnectivity.test.ts aprueba 2/2 casos filtrados en 26ms sin errores ni advertencias en stderr | APROBADO | 02/12/2026 18:10 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs |
| CP-H75-PWA-18 | Coexistencia post-merge con origin/develop (HU-33) en detalle de patrulla, bandeja, servicio de misiones y Socket.io | Regresión / Integración | Integración / Sistema | Alta | Rama feature/H75-cerrar-operativo-recuperacion tras merge con origin/develop (HU-33) y regeneración OpenAPI | Ejecución de suite completa (76 archivos) y 9 suites H75/terreno asociadas | Cero colisiones de contratos OpenAPI, lógica de aceptación/detalle de misiones o suscripciones de socket | 9/9 suites relacionadas aprueban 102/102 tests en 2.62s y suite global aprueba 456/456 tests en 29.37s | APROBADO | 05/12/2026 19:54 | 05/12/2026 19:54 | chore(merge): sincronizar origin/develop (HU-33) y regenerar tipos OpenAPI |
| CP-H75-PWA-19 | Manejo reactivo de sgrai:sync-error en UI y preservación parcial de recursos del servidor bajo mantenerOptimista | Offline-First / Integridad | Integración / Componentes | Alta | Misión RECUPERACION con reporte optimista offline encolado y actualización posterior desde servidor o evento sgrai:sync-error | Dispatch CustomEvent sgrai:sync-error (misionId coincidente) en RecuperacionReporteCierreCard y obtenerDetalleMision con reportePatrulla optimista + recursos del servidor | Muestra alerta en tarjeta y llama showError en toast; obtenerDetalleMision preserva rec.recursos del servidor junto a reportePatrulla optimista | RecuperacionReporteCierreCard.test.tsx (6/6) y misionesService.test.ts (37/37, línea 2181) aprueban ambos casos de regresión | APROBADO | 05/12/2026 19:54 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs |
| CP-H75-PWA-20 | Exclusión de activos esIndividual en totales del modal, fallback 0 en resumen y supresión de falso mensaje offline sin reportePatrulla | UI / Integridad Terreno | Componentes | Media | Misión RECUPERACION en curso con activo esIndividual: true y bandera sincronizacionPendiente: true sin reportePatrulla | Modal de confirmación con Planchas de Zinc (15 de 20 un.) + Camioneta 4x4 (esIndividual), renderizado de resumen y detalle offline sin reportePatrulla | Totales del modal excluyen esIndividual (muestran 15 de 20 un. y 5 un.); resumen de activo individual muestra Consumido: 0 / 1 un. (Devolver: 1 un. · Activo individual); page.tsx no muestra mensaje de reporte en cola local si no existe reportePatrulla | RecuperacionReporteCierreCard.test.tsx (líneas 195-234) y PatrullaRecuperacion.test.tsx (3/3) verifican todos los escenarios | APROBADO | 05/12/2026 19:54 | 05/12/2026 19:54 | fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs |

---

## 4. Exportación Tabular (TSV)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H75-PWA-01	Ejecución de suite PatrullaRecuperacion.test.tsx y cobertura unitaria de reporteRecuperacionService.ts / useConnectivity.ts	Funcional / Unitaria / Regresión	Integración / Unitaria	Crítica	Rama feature/H75-cerrar-operativo-recuperacion con RecuperacionMisionEstadoCard refactorizado	Comandos npm test y ejecución de las suites H75/sync en Vitest	100% de pruebas en verde (exit code 0) y pruebas unitarias dedicadas para reporteRecuperacionService.ts y REPORTAR_CIERRE_RECUPERACION en useConnectivity	En Re-Test 1 aprobó 74/74 archivos (421/421 tests); en Re-Test Final aprueba 76/76 archivos (456/456 tests en 29.37s) con exit code 0	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-02	Validación RBAC (reportes:crear) en detalle de recuperación, esquema Zod previo a IndexedDB y sincronización reactiva de consumos	Seguridad / RBAC / Validación	Integración / Unitaria	Alta	Operador patrulla autenticado sin permiso reportes:crear o envío con consumos inválidos / activos esIndividual	Inspección y pruebas de page.tsx, reporteRecuperacion.ts, reporteRecuperacionService.ts y RecuperacionReporteCierreCard.tsx	Formulario bloqueado sin reportes:crear; payload validado con Zod antes de encolar en outbox; inputs resincronizados ante cambios de misión	PatrullaRecuperacion.test.tsx verifica bloqueo sin reportes:crear; reporteRecuperacionService.test.ts (4/4) valida rechazo 400 previo a API; RecuperacionReporteCierreCard.test.tsx verifica useEffect e input vaciable	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-03	Integridad Offline-First en obtenerDetalleMision, aceptación offline de RECUPERACION, reconciliación en useConnectivity y ConnectionStatusBadge	Offline-First / Resiliencia / ICS	Integración	Alta	Dispositivo sin cobertura celular ejecutando aceptación o reporte de cierre de recuperación	misionesService.ts, offlineQueue.ts, useConnectivity.ts y page.tsx con simulación navigator.onLine = false	Reporte offline preservado ante GET /api/misiones/{id}; aceptación offline fija EN_RECUPERACION sin estadoIncidente; useConnectivity sincroniza reportadoPor o revierte ante 4xx; actualizarPendientes() invocado	Preservación optimista, resolverEstadoPatrullaPorTipo en aceptación offline, rollback de reporte optimista y llamada a actualizarPendientes() verificados en código y suites verdes	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-04	Escucha WebSocket de recuperacion:actualizada en useTerrenoSocket.ts y control de concurrencia / falsos positivos de toast en PatrullaDetailPage	Tiempo Real / Concurrencia	Integración	Alta	Patrulla suscrita a patrulla:{id} viendo detalle de misión RECUPERACION al recibir eventos simultáneos de cierre	useTerrenoSocket.ts, useTerrenoSocket.test.ts y page.tsx ante evento socket recuperacion:actualizada	Suscripción activa a recuperacion:actualizada; filtrado por misionId; guarda concurrente evitando doble GET/doble toast y cero falsos positivos con mision === null	useTerrenoSocket.test.ts (7/7 en Re-Test Final, 37ms) valida suscripción recuperacion:actualizada; page.tsx protege concurrencia de refrescos y toasts	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-05	Sincronización íntegra del contrato api-generated.d.ts con OpenAPI de sgrai-api y derivación de tipos en servicios/offline	Contrato / Tipado	Estática / Integración	Media	Contrato src/types/api-generated.d.ts regenerado frente a misionesService.ts y offline.ts	Inspección de api-generated.d.ts, offline.ts y misionesService.ts junto a npx tsc --noEmit	api-generated.d.ts regenerado incluyendo recuperacion y esIndividual en GET /api/misiones/{id} y fechaCierre en listado; cero casts inseguros en d.recuperacion; tipos derivados desde paths/schemas	api-generated.d.ts regenerado (resincronizado además con HU-33); offline.ts y misionesService.ts consumen tipos derivados sin casts inseguros; tsc --noEmit finaliza con 0 errores	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-06	Alineación base de manual H75 / contratos-terreno.md con formulario de cierre y cumplimiento de tokens CSS (--radius-none)	Documentación / UI CSS	Documentación / Estática	Media	Archivos docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md, docs/api/contratos-terreno.md y módulos CSS de Recuperacion*	Verificación grep de --color-border y border-radius, revisión estructural de docs y CSS Modules	Cero usos de --color-border; border-radius: var(--radius-none, 0px); sin clases huérfanas; ruta relativa en contratos-terreno.md y sección de formulario de cierre en manual y contrato	0 usos de --color-border, border-radius: var(--radius-none, 0px) en ambas hojas CSS y secciones operativas incorporadas	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-07	Integridad de aserción en useConnectivity.test.ts ante 409 en REPORTAR_CIERRE_RECUPERACION y fidelidad OpenAPI en mocks de reporteRecuperacionService.test.ts	Unitaria / Contrato	Unitaria	Media	Suites useConnectivity.test.ts y reporteRecuperacionService.test.ts tras commit de corrección H75	npx vitest run src/hooks/__tests__/useConnectivity.test.ts -t REPORTAR_CIERRE_RECUPERACION e inspección de useConnectivity.test.ts:1171-1274 y reporteRecuperacionService.test.ts:74-113	Cero AssertionError en stderr, expect(ok).toBe(true), despacho único de sgrai:outbox-synced, warnSpy sin llamadas y mocks alineados a ReportarCierreRecuperacionResponse (message y data.hito) sin as unknown as never	useConnectivity.test.ts aprueba 2/2 casos filtrados en 26ms con 0 mensajes en stderr y expect(ok).toBe(true); reporteRecuperacionService.test.ts aprueba 4/4 casos en 9ms usando components[schemas][ReportarCierreRecuperacionResponse] sin casts inseguros	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs
BUG-H75-PWA-08	Consumidor visual de sgrai:sync-error en cierre de recuperación, preservación de d.recuperacion bajo mantenerOptimista, mensaje offline y exclusión de esIndividual	Offline-First / UI / Integridad	Integración	Alta	Rechazo 409/4xx en sincronización offline de REPORTAR_CIERRE_RECUPERACION o misión con activos esIndividual: true	Inspección de RecuperacionReporteCierreCard.tsx:99-193, misionesService.ts:964-970, page.tsx:282-289,521-525 y filtro REPORTAR_CIERRE_RECUPERACION / BUG-H75-PWA-08 en Vitest	Alerta/toast visible al recibir sgrai:sync-error; obtenerDetalleMision preserva datosBaseMision.recuperacion junto con reporte optimista; mensajeOffline solo si hay reportePatrulla; esIndividual excluido de totales consumibles y con fallback 0	RecuperacionReporteCierreCard.tsx, misionesService.ts y page.tsx implementan todas las correcciones; 5/5 pruebas de regresión dirigidas (RecuperacionReporteCierreCard.test.tsx 6/6, misionesService.test.ts 37/37, PatrullaRecuperacion.test.tsx 3/3) aprobadas	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs
BUG-H75-PWA-09	Homologación de respuesta 200 OK (message y data.hito) en docs/api/contratos-terreno.md y actualización de uso GPS en H75-cierre-operativo-recuperacion-patrulla.md	Documentación / Contrato	Documentación	Media	Archivos docs/api/contratos-terreno.md y docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md frente a api-generated.d.ts	Comparación de contratos-terreno.md:487-519 vs ReportarCierreRecuperacionResponse y H75-cierre-operativo-recuperacion-patrulla.md:44-49 vs reporteRecuperacionService.ts	Contrato 200 OK documenta message y data.hito conforme a api-generated.d.ts; manual H75 documenta GPS opcional en el envío de cierre y reemplaza referencia a seguimiento pasivo	contratos-terreno.md:487-519 documenta message y data.hito exactos; manual H75:45,49 especifica envío de reporte de cierre en reportarCierreRecuperacionTerreno y captura GPS opcional	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs
CP-H75-PWA-01	Preservación de tipoMision y fechaCierre en MisionLocal, sincronizarMisiones y obtenerDetalleMision	Funcional / Unitaria	Unitaria	Alta	misionesService.ts consumiendo respuestas de GET /api/misiones y GET /api/misiones/{id}	Respuestas mock con tipoMision: RECUPERACION y fechaCierre: 2026-11-20T16:30:00Z	MisionLocal persiste tipoMision, fechaCierre y datosAdicionales.tipoMision en IndexedDB sin truncar valores	Verificado en misionesService.ts y suite misionesService.test.ts (37/37 aprobadas en 49ms)	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(misiones): preservar tipoMision y fechaCierre en MisionLocal y misionesService (H75)
CP-H75-PWA-02	Aceptación online de misión RECUPERACION manteniendo estadoPatrulla = EN_RECUPERACION sin forzar estadoIncidente	Funcional / ICS	Unitaria	Alta	Misión RECUPERACION en estado DESPACHADA sin incidente asociado (incidenteId vacío) y conexión activa	POST /api/misiones/mis-rec-01/aceptar con incidente: null, patrulla.estado: EN_RECUPERACION, HTTP 200	resultado.mision.estado === EN_CURSO, estadoPatrulla === EN_RECUPERACION y estadoIncidente === undefined	misionesService.test.ts (37/37 aprobadas en 49ms) verifica transición ICS exacta para RECUPERACION	APROBADO	30/11/2026 13:15	05/12/2026 19:54	fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa
CP-H75-PWA-03	Renderizado de chip Recuperación operativa y actualización automática al recibir sgrai:mision-sincronizada en bandeja de patrulla	Funcional / Tiempo Real	Componentes	Alta	PatrullaMisionesPage montado con useAuth patrulla activa y sincronizarMisiones mockeado	Misión MIS-REC-001 (RECUPERACION, EN_CURSO -> COMPLETADA) + CustomEvent(sgrai:mision-sincronizada)	Muestra chip Recuperación operativa en MisionCard y actualiza estado a Finalizada al recibir evento de sincronización	PatrullaMisionesPage.test.tsx aprueba 6/6 casos en 252ms validando chip y transición a Finalizada	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-04	Aceptación de misión RECUPERACION desde detalle mostrando textos operativos de recuperación y vista En Trayecto / Recuperación	Funcional / UI	Componentes	Alta	PatrullaMisionDetailPage con misión RECUPERACION en estado DESPACHADA y permiso misiones:terreno:verificar	Clic en botón Aceptar Misión con mock aceptarMisionPatrulla devolviendo EN_CURSO y EN_RECUPERACION	Despliega descripción específica de recuperación antes de aceptar y transiciona a En Trayecto / Recuperación con patrulla En recuperación	PatrullaDetailPage.test.tsx aprueba 17/17 casos en 588ms, incluyendo flujo de aceptación RECUPERACION	APROBADO	30/11/2026 13:15	05/12/2026 19:54	fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa
CP-H75-PWA-05	Renderizado de RecuperacionMisionEstadoCard en estado EN_CURSO exponiendo el formulario de cierre en terreno	UI / Componentes	Componentes	Alta	Misión RECUPERACION en estado EN_CURSO pasada a RecuperacionMisionEstadoCard	Prop mision (MIS-REC-101, estado: EN_CURSO, tipoMision: RECUPERACION)	Renderiza recuperacion-reporte-cierre-card, título Cierre de Operativo en Terreno, chip En ejecución y botón Enviar Reporte de Cierre	RecuperacionMisionEstadoCard.test.tsx aprueba caso 1/2 (2/2 en 130ms)	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts
CP-H75-PWA-06	Renderizado de RecuperacionMisionEstadoCard en estado COMPLETADA confirmando cierre formal, fecha de cierre y disponibilidad	UI / Componentes	Componentes	Alta	Misión RECUPERACION en estado COMPLETADA con fechaCierre informada	Prop mision (estado: COMPLETADA, fechaCierre: 2026-11-20T16:30:00Z)	Muestra recuperacion-concluida-resumen, chip Finalizada, Disponible para nueva asignación, fecha de cierre formateada y banner de confirmación	RecuperacionMisionEstadoCard.test.tsx aprueba caso 2/2 (2/2 en 130ms)	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-07	Validación de resumen mínimo de 10 caracteres, apertura de modal de confirmación, cálculo de remanente y envío en RecuperacionReporteCierreCard	Funcional / UI	Componentes	Alta	RecuperacionReporteCierreCard montado con Planchas de Zinc (cantidadAsignada: 20) y Camioneta 4x4 (esIndividual: true)	Resumen corto -> resumen válido (>=10 chars) + consumo 15 -> confirmación en ModalConfirmacionCierreRecuperacion	Rechaza resumen <10 chars; abre modal calculando remanente 5 un.; invoca reportarCierreRecuperacionTerreno y dispara onReporteEnviado	RecuperacionReporteCierreCard.test.tsx aprueba 6/6 casos en 269ms	APROBADO	30/11/2026 13:15	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-08	Bloqueo en 0 de activos individuales (esIndividual: true) y edición vaciable de consumibles en RecuperacionReporteCierreCard	Funcional / UX Terreno	Componentes	Alta	RecuperacionReporteCierreCard montado con recurso consumible y activo individual Camioneta 4x4	Inspección de input Consumido de Camioneta 4x4 y cambio de Consumido de Planchas de Zinc de 20 a vacío y luego 15	Activo individual deshabilitado en 0 con etiqueta Activo individual (se reintegra íntegro); input consumible admite vacío durante edición sin forzar 0	RecuperacionReporteCierreCard.test.tsx aprueba caso de bloqueo y edición vaciable (6/6 en 269ms)	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-09	Exclusión de formularios de triage de incidentes en detalle de misiones de tipo RECUPERACION	Funcional / Regla ICS	Componentes	Alta	PatrullaMisionDetailPage con mision.tipoMision === RECUPERACION en EN_CURSO o COMPLETADA	Evaluación de mostrarFormulariosTecnicos para RECUPERACION en PatrullaMisionDetailPage	No monta formularios-reporte-tecnico (categorización, prioridad ni informe de verificación de incidentes)	PatrullaRecuperacion.test.tsx (3/3 en 204ms) confirma ausencia de formularios-reporte-tecnico y transición a Finalizada	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-10	Sincronización reactiva de pantalla de inicio ante sgrai:mision-sincronizada para patrulla activa con misión RECUPERACION	Integración / UI	Componentes	Media	Componentes de inicio montados para patrulla activa	Ejecución de suite global incluyendo TerrenoHomePage.test.tsx	Refresca métricas y lista de misiones en atención sin excluir RECUPERACION	Aprobado dentro de suite global Vitest (76/76 archivos, 456/456 tests en 29.37s)	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-11	Separación arquitectónica de roles: ausencia de vistas del rol ENCARGADO o cierres administrativos en sgrai-pwa	Seguridad / Arquitectura	Estática	Alta	Repositorio sgrai-pwa (web-app) auditado en rama feature/H75-cerrar-operativo-recuperacion	Inspección de rutas generadas por npm run build (8/8) y alcance funcional de patrulla/cuadrilla	Cero vistas de ENCARGADO y ninguna llamada directa desde sgrai-pwa a POST /api/eventos-atp/recuperacion/{id}/cerrar	Confirmado en rutas App Router (/, /login, /perfil, /patrulla/misiones, /patrulla/misiones/[id], /cuadrilla/misiones, /cuadrilla/misiones/[id]); cierre formal delegado a sgrai-web/sgrai-api	APROBADO	30/11/2026 13:15	05/12/2026 19:54	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-12	Análisis estático ESLint (npm run lint) y verificación estricta de tipos TypeScript (npx tsc --noEmit)	Estática / Calidad	Estática	Media	Dependencias instaladas en web-app sobre HEAD actual de rama H75	Comandos npm run lint y npx tsc --noEmit	Exit code 0, cero errores/advertencias de ESLint y cero errores de compilación TypeScript	Ambos comandos finalizaron con exit code 0, 0 errores y 0 advertencias en Re-Test Final	APROBADO	30/11/2026 13:15	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-13	Compilación productiva Next.js 16.3.4 (npm run build) y generación de rutas estáticas y dinámicas	Compilación / Build	Sistema	Alta	Código fuente completo en feature/H75-cerrar-operativo-recuperacion	Comando npm run build (next build --webpack)	Compilación exitosa, validación TS verde y prerenderizado completo de rutas (8/8) con exit code 0	Compiled successfully in 4.5s, Finished TypeScript in 4.2s, Generating static pages (8/8) in 560ms, exit code 0	APROBADO	30/11/2026 13:15	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-14	Estándares UI/UX de terreno: cero emojis, uso exclusivo de lucide-react, border-radius 0px y prohibición de next/font/google y any	UI / UX / Accesibilidad	Estática	Media	Archivos .ts, .tsx, .css y docs H75 auditados en HEAD	Escaneo de emojis en 6 archivos clave, grep de next/font/google, grep de border-radius, grep de --color-border y grep de any nuevo en git diff	0 emojis, 0 imports next/font/google, 0 usos de --color-border, 0 usos nuevos de any y border-radius: var(--radius-none, 0px)	Todos los controles estáticos retornaron 0 incidencias y border-radius: var(--radius-none, 0px) en RecuperacionMisionEstadoCard.module.css:14 y RecuperacionReporteCierreCard.module.css:7,55,90	APROBADO	30/11/2026 13:15	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-15	Bloqueo en UI del formulario de cierre de recuperación cuando el operador carece del permiso reportes:crear	Seguridad / RBAC	Componentes	Alta	PatrullaMisionDetailPage con usuario PATRULLA_VERIFICADORA cuyo tienePermiso(reportes:crear) retorna false	Renderizado de PatrullaMisionDetailPage con misión RECUPERACION en curso sin permiso reportes:crear	Deshabilita textarea Resumen de cierre en terreno y botón Enviar Reporte de Cierre	PatrullaRecuperacion.test.tsx (3/3 en 204ms) verifica atributos disabled en ambos controles	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-16	Validación previa de stock, activos individuales (esIndividual), encolado offline y propagación de error 409 en reportarCierreRecuperacionTerreno	Funcional / Offline / Servicio	Unitaria	Alta	reporteRecuperacionService.ts con reportarCierreRecuperacionSchema y mocks de apiClient.POST / offlineQueue	Consumo 1 sobre esIndividual, consumo excesivo sobre asignado, modo navigator.onLine = false y respuesta 409	Rechaza con MisionServiceError(400) sin llamar API ante excesos/individuales; encola REPORTAR_CIERRE_RECUPERACION offline; propaga MisionServiceError(409)	reporteRecuperacionService.test.ts aprueba 4/4 casos en 9ms	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-17	Reconciliación exitosa (200 OK) y rollback (409) de acción REPORTAR_CIERRE_RECUPERACION en outbox	Offline-First / Sync	Unitaria / Integración	Alta	useConnectivity con acción REPORTAR_CIERRE_RECUPERACION encolada y respuestas HTTP 200 OK y 409 Conflict	Filtro REPORTAR_CIERRE_RECUPERACION en src/hooks/__tests__/useConnectivity.test.ts	En 200 OK actualiza reportePatrulla en IndexedDB; en 409 revierte reporte optimista, emite sgrai:sync-error, retorna true y limpia outbox sin AssertionError	useConnectivity.test.ts aprueba 2/2 casos filtrados en 26ms sin errores ni advertencias en stderr	APROBADO	02/12/2026 18:10	05/12/2026 19:54	fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs
CP-H75-PWA-18	Coexistencia post-merge con origin/develop (HU-33) en detalle de patrulla, bandeja, servicio de misiones y Socket.io	Regresión / Integración	Integración / Sistema	Alta	Rama feature/H75-cerrar-operativo-recuperacion tras merge con origin/develop (HU-33) y regeneración OpenAPI	Ejecución de suite completa (76 archivos) y 9 suites H75/terreno asociadas	Cero colisiones de contratos OpenAPI, lógica de aceptación/detalle de misiones o suscripciones de socket	9/9 suites relacionadas aprueban 102/102 tests en 2.62s y suite global aprueba 456/456 tests en 29.37s	APROBADO	05/12/2026 19:54	05/12/2026 19:54	chore(merge): sincronizar origin/develop (HU-33) y regenerar tipos OpenAPI
CP-H75-PWA-19	Manejo reactivo de sgrai:sync-error en UI y preservación parcial de recursos del servidor bajo mantenerOptimista	Offline-First / Integridad	Integración / Componentes	Alta	Misión RECUPERACION con reporte optimista offline encolado y actualización posterior desde servidor o evento sgrai:sync-error	Dispatch CustomEvent sgrai:sync-error (misionId coincidente) en RecuperacionReporteCierreCard y obtenerDetalleMision con reportePatrulla optimista + recursos del servidor	Muestra alerta en tarjeta y llama showError en toast; obtenerDetalleMision preserva rec.recursos del servidor junto a reportePatrulla optimista	RecuperacionReporteCierreCard.test.tsx (6/6) y misionesService.test.ts (37/37, línea 2181) aprueban ambos casos de regresión	APROBADO	05/12/2026 19:54	05/12/2026 19:54	fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs
CP-H75-PWA-20	Exclusión de activos esIndividual en totales del modal, fallback 0 en resumen y supresión de falso mensaje offline sin reportePatrulla	UI / Integridad Terreno	Componentes	Media	Misión RECUPERACION en curso con activo esIndividual: true y bandera sincronizacionPendiente: true sin reportePatrulla	Modal de confirmación con Planchas de Zinc (15 de 20 un.) + Camioneta 4x4 (esIndividual), renderizado de resumen y detalle offline sin reportePatrulla	Totales del modal excluyen esIndividual (muestran 15 de 20 un. y 5 un.); resumen de activo individual muestra Consumido: 0 / 1 un. (Devolver: 1 un. · Activo individual); page.tsx no muestra mensaje de reporte en cola local si no existe reportePatrulla	RecuperacionReporteCierreCard.test.tsx (líneas 195-234) y PatrullaRecuperacion.test.tsx (3/3) verifican todos los escenarios	APROBADO	05/12/2026 19:54	05/12/2026 19:54	fix(h75): resolver observaciones QA de sync-error, esIndividual, tests y docs
```

---

## 5. Guía de Ejecución y Replicabilidad Paso a Paso (Re-Test Final)

Todos los comandos se ejecutan desde la raíz del repositorio `web-app` (`sgrai-pwa`) sobre la rama `feature/H75-cerrar-operativo-recuperacion`.

### 5.1 Suite completa de Vitest (`npm test`)

```bash
npm test
```

Salida real obtenida (`05/12/2026 19:50`):

```text
 RUN  v3.2.7 /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app

 Test Files  76 passed (76)
      Tests  456 passed (456)
   Start at  19:50:07
   Duration  29.37s
```

### 5.2 Ejecución dirigida de las suites asociadas a HU-75 y sincronización offline/Socket.io

```bash
npx vitest run \
  src/services/__tests__/reporteRecuperacionService.test.ts \
  src/services/__tests__/misionesService.test.ts \
  src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx \
  src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx \
  'src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx' \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx' \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx' \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/hooks/__tests__/useTerrenoSocket.test.ts
```

Salida real obtenida (`05/12/2026 19:53`):

```text
 ✓ src/services/__tests__/misionesService.test.ts (37 tests) 49ms
 ✓ src/services/__tests__/reporteRecuperacionService.test.ts (4 tests) 9ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (7 tests) 37ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests) 158ms
 ✓ src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx (2 tests) 152ms
 ✓ src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx (6 tests) 313ms
 ✓ src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx (6 tests) 252ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx (3 tests) 236ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (17 tests) 588ms

 Test Files  9 passed (9)
      Tests  102 passed (102)
   Start at  19:53:06
   Duration  2.62s (transform 1.70s, setup 1.36s, collect 5.67s, tests 1.79s, environment 5.88s, prepare 700ms)
```

Verificación puntual de `BUG-H75-PWA-07` sin errores en `stderr`:

```bash
npx vitest run src/hooks/__tests__/useConnectivity.test.ts -t REPORTAR_CIERRE_RECUPERACION
```

Salida real obtenida (`05/12/2026 19:53`):

```text
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests | 18 skipped) 26ms
   ✓ useConnectivity hook > sincroniza REPORTAR_CIERRE_RECUPERACION en 200 OK actualizando reportePatrulla local 21ms
   ✓ useConnectivity hook > revierte reporte optimista y emite sgrai:sync-error cuando REPORTAR_CIERRE_RECUPERACION recibe 409 4ms

 Test Files  1 passed (1)
      Tests  2 passed | 18 skipped (20)
   Start at  19:53:04
   Duration  995ms
```

Verificación puntual de regresiones `BUG-H75-PWA-07` y `BUG-H75-PWA-08`:

```bash
npx vitest run \
  src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  -t "REPORTAR_CIERRE_RECUPERACION|BUG-H75-PWA-08"
```

Salida real obtenida (`05/12/2026 19:54`):

```text
 ✓ src/services/__tests__/misionesService.test.ts (37 tests | 36 skipped) 4ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests | 18 skipped) 35ms
 ✓ src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx (6 tests | 4 skipped) 167ms

 Test Files  3 passed (3)
      Tests  5 passed | 58 skipped (63)
   Start at  19:54:05
   Duration  1.50s
```

Ejecución exclusiva de las 5 suites núcleo de recuperación y Socket.io (`05/12/2026 19:53`):

```bash
npx vitest run \
  src/services/__tests__/reporteRecuperacionService.test.ts \
  src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx \
  src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx' \
  src/hooks/__tests__/useTerrenoSocket.test.ts
```

Salida real obtenida (`22/22` en `1.73s`):

```text
 ✓ src/services/__tests__/reporteRecuperacionService.test.ts (4 tests) 9ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (7 tests) 33ms
 ✓ src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx (2 tests) 130ms
 ✓ src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx (6 tests) 269ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx (3 tests) 204ms

 Test Files  5 passed (5)
      Tests  22 passed (22)
   Start at  19:53:29
   Duration  1.73s
```

### 5.3 Verificación estática (ESLint, TypeScript, Build de producción y auditoría de UI/fuentes)

```bash
npm run lint && npx tsc --noEmit
npm run build
```

Salidas reales obtenidas (`05/12/2026 19:51` – `19:53`):
- `npm run lint`: `exit code 0` (`0` errores, `0` advertencias).
- `npx tsc --noEmit`: `exit code 0` (`0` errores).
- `npm run build` (`next build --webpack`): `exit code 0` (`Compiled successfully in 4.5s`, `Finished TypeScript in 4.2s`, `Collecting page data using 11 workers in 419ms`, `Generating static pages using 11 workers (8/8) in 560ms`, `Collecting build traces in 9.2s`, `Finalizing page optimization in 9.3s`).

Auditoría de fuentes, CSS Modules, tipado estricto y prohibición de emojis (`05/12/2026 19:53`):

```bash
grep -rn "next/font/google" src/ || echo "OK: sin Google Fonts"
grep -rn "border-radius" src/components/misiones/Recuperacion*.css || echo "OK: sin border-radius"
grep -rn "\-\-color-border" src/components/misiones/Recuperacion* src/app/'(terreno)'/patrulla/misiones/ || echo "OK: sin --color-border"
git diff origin/develop...HEAD -- 'src/' | grep -E "^\+.*(: any\b|as any\b|<any>)" || echo "OK: sin any nuevo"
```

Salidas reales obtenidas:
- `OK: sin Google Fonts`
- `src/components/misiones/RecuperacionMisionEstadoCard.module.css:14:  border-radius: var(--radius-none, 0px);`
- `src/components/misiones/RecuperacionReporteCierreCard.module.css:7, 55, 90:  border-radius: var(--radius-none, 0px);`
- `OK: sin --color-border`
- `OK: sin any nuevo`
- `OK: emoji check complete` (`0` emojis en los archivos fuente y documentales H75 evaluados)

### 5.4 Verificación de contratos HTTP (`cURL`) contra `sgrai-api`

Comprobación de disponibilidad de servicios locales en la sesión del `05/12/2026`:

```bash
curl -s -o /dev/null -w "4001:%{http_code}\n" --max-time 2 http://localhost:4001/openapi.json || true
curl -s -o /dev/null -w "3001:%{http_code}\n" --max-time 2 http://localhost:3001/openapi.json || true
curl -s -o /dev/null -w "3002:%{http_code}\n" --max-time 2 http://localhost:3002/terreno/login || true
```

Salida real obtenida:

```text
4001:000
3001:000
3002:000
```

*(Sin procesos locales activos en los puertos `4001`, `3001` ni `3002` durante la sesión de Re-Test Final; las evidencias HTTP se sustentan en los contratos OpenAPI generados en `src/types/api-generated.d.ts` y mocks contractuales tipados en `reporteRecuperacionService.test.ts` y `useConnectivity.test.ts`.)*

#### 1) Autenticación de Patrulla Verificadora (`POST /api/seguridad/login`)

```bash
TOKEN=$(curl -s -X POST http://localhost:4001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"francisca.patrulla@valdivia.cl","password":"Valdivia2026!"}' \
  | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token || '');")
```

#### 2) Consulta de detalle de misión de recuperación (`GET /api/misiones/{id}`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" \
  http://localhost:4001/api/misiones/60000000-0000-4000-8000-000000000075 \
  -H "Authorization: Bearer $TOKEN"
```

#### 3) Aceptación de misión de recuperación (`POST /api/misiones/{id}/aceptar`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST \
  http://localhost:4001/api/misiones/60000000-0000-4000-8000-000000000075/aceptar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"latitud":-39.819588,"longitud":-73.245209}'
```

#### 4) Reporte de cierre de recuperación desde terreno (`POST /api/misiones/{id}/reportar-cierre-recuperacion`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST \
  http://localhost:4001/api/misiones/60000000-0000-4000-8000-000000000075/reportar-cierre-recuperacion \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resumenCierre": "Se entregaron 7 frazadas termicas a 3 familias del sector Collico y se verifico rehabilitacion del acceso.",
    "consumos": [
      {
        "recursoId": "11111111-1111-4111-8111-111111111111",
        "cantidadConsumida": 7
      }
    ],
    "latitud": -39.819588,
    "longitud": -73.245209
  }'
```

Respuesta contractual esperada (`200 OK`, según `ReportarCierreRecuperacionResponse` en `src/types/api-generated.d.ts` y `docs/api/contratos-terreno.md:487-519`):

```json
{
  "message": "Reporte de cierre enviado al Centro de Mando. Pendiente de confirmación formal.",
  "data": {
    "misionId": "60000000-0000-4000-8000-000000000075",
    "recuperacionId": "30000000-0000-4000-8000-000000000001",
    "reportePatrulla": {
      "resumen": "Se entregaron 7 frazadas termicas a 3 familias del sector Collico y se verifico rehabilitacion del acceso.",
      "consumos": [
        {
          "recursoId": "11111111-1111-4111-8111-111111111111",
          "cantidadConsumida": 7
        }
      ],
      "reportadoEn": "2026-12-05T19:54:00.000Z",
      "reportadoPor": {
        "id": "00000000-0000-4000-8000-000000000004",
        "nombre": "Francisca Patrulla"
      }
    },
    "hito": {
      "id": "70000000-0000-4000-8000-000000000075",
      "misionId": "60000000-0000-4000-8000-000000000075",
      "hito": "REPORTE_CIERRE_RECUPERACION",
      "descripcion": "Reporte de cierre de recuperación enviado desde terreno",
      "creadoEn": "2026-12-05T19:54:00.000Z"
    }
  }
}
```

#### 5) Control RBAC negativo desde rol Patrulla hacia cierre formal exclusivo de Encargado (`POST /api/eventos-atp/recuperacion/{id}/cerrar`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST \
  http://localhost:4001/api/eventos-atp/recuperacion/30000000-0000-4000-8000-000000000001/cerrar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"resumenCierre":"Intento no autorizado desde rol patrulla verificadora"}'
```

Respuesta contractual esperada: `HTTP 403 Forbidden` (operación restringida al rol `ENCARGADO` en `sgrai-web`/`sgrai-api`).

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación / Regla (HU-75) | Responsabilidad Arquitectónica | Cobertura Verificada en `sgrai-pwa` | Estado Final (`05/12/2026`) | Referencia |
|---|---|---|---|---|
| **CA-1:** En el detalle del operativo `EN_EJECUCION`, acción `'Declarar Concluido'` disponible para `ENCARGADO` | `sgrai-web` (Centro de Mando) | Fuera de alcance en PWA (`CP-H75-PWA-11`). En terreno, el formulario de cierre queda protegido por `reportes:crear` (`CP-H75-PWA-15`, `BUG-H75-PWA-02`) | **Aprobado** | `CP-H75-PWA-05`, `CP-H75-PWA-09`, `CP-H75-PWA-11`, `CP-H75-PWA-15`, `BUG-H75-PWA-02` |
| **CA-2:** Confirmación explícita mediante modal requiriendo resumen de cierre | `sgrai-web` (Encargado) + contraparte terreno en `sgrai-pwa` | `ModalConfirmacionCierreRecuperacion` y `validarReporteCierreRecuperacion` validan resumen `10..2000`, excluyen activos `esIndividual` de totales y aplican fallback `0` (`CP-H75-PWA-07`, `CP-H75-PWA-08`, `CP-H75-PWA-20`, `BUG-H75-PWA-08`) | **Aprobado** | `CP-H75-PWA-07`, `CP-H75-PWA-08`, `CP-H75-PWA-16`, `CP-H75-PWA-20`, `BUG-H75-PWA-02`, `BUG-H75-PWA-08` |
| **CA-3:** Transacción atómica en API: `recuperacion.estado = 'COMPLETADA'`, reintegro de `recurso.cantidad_en_uso` y transición de patrullas a `DISPONIBLE` | `sgrai-api` (Backend / PostgreSQL) + reflejo terreno en `sgrai-pwa` | Cierre formal reflejado en PWA (`CP-H75-PWA-06`), preservación optimista sin perder `recursos` del servidor (`misionesService.ts:964-970`, `CP-H75-PWA-19`), sincronización `200`, rollback `409` y feedback visual `sgrai:sync-error` (`CP-H75-PWA-17`, `BUG-H75-PWA-08`) | **Aprobado** | `CP-H75-PWA-01`, `CP-H75-PWA-02`, `CP-H75-PWA-06`, `CP-H75-PWA-17`, `CP-H75-PWA-19`, `BUG-H75-PWA-03`, `BUG-H75-PWA-08` |
| **CA-4:** Emisión WebSocket `recuperacion:actualizada` a salas `encargado` y `mapa` (y sincronización hacia patrulla) | `sgrai-api` (Socket.io) + escucha reactiva en `sgrai-pwa` | `useTerrenoSocket` suscrito a `recuperacion:actualizada` (`7/7` tests) y `PatrullaMisionDetailPage` protegido contra doble `GET`/doble toast (`BUG-H75-PWA-04`, `CP-H75-PWA-03`, `CP-H75-PWA-10`, `CP-H75-PWA-18`) | **Aprobado** | `CP-H75-PWA-03`, `CP-H75-PWA-10`, `CP-H75-PWA-18`, `BUG-H75-PWA-04` |
| **Calidad, Contratos OpenAPI, Testing y Documentación de Terreno** | Transversal (`sgrai-pwa`) | `api-generated.d.ts` sincronizado (`BUG-H75-PWA-05`), `npm test` `456/456`, `lint`/`tsc`/`build` en verde (`CP-H75-PWA-12`..`14`), `useConnectivity.test.ts` sin `AssertionError` en `stderr` (`BUG-H75-PWA-07`), y `contratos-terreno.md` / manual H75 homologados (`BUG-H75-PWA-09`) | **Aprobado** | `BUG-H75-PWA-01`, `BUG-H75-PWA-05`, `BUG-H75-PWA-06`, `BUG-H75-PWA-07`, `BUG-H75-PWA-09`, `CP-H75-PWA-12`, `CP-H75-PWA-13`, `CP-H75-PWA-14`, `CP-H75-PWA-18` |
