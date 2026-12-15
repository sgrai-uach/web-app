# Auditoría Técnica y Matriz de Casos de Prueba — HU-[44]: Solicitud de Apoyo Adicional en Terreno por Delegado de Cuadrilla (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h44-solicitar-apoyo-adicional-terreno`  
**Historia de Usuario:** HU-[44] — Indicar en el reporte de terreno si se requiere apoyo adicional de recursos materiales o humanos, especificando las necesidades  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `06/12/2026 01:17 -03:00`  
**Fecha y Hora de Ciclo Re-Test Final:** `06/12/2026 20:31 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, ESLint 9, IndexedDB `idb` 8.0.2, `openapi-fetch` 0.17.0  
**Dictamen de Auditoría:** **APROBADO EN RE-TEST PARA INTEGRACIÓN EN `develop` (`4` defectos subsanados y verificados en `CORREGIDO`; `11` casos funcionales base `APROBADO`; `0` defectos abiertos)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades establecida en la arquitectura del sistema SGRAI (`AGENTS.md §1`), la migración de base de datos en PostgreSQL (`detalle_apoyo_requerido` en `reporte_terreno`), la persistencia transaccional (`requiere_apoyo_adicional = true` y `detalle_apoyo_requerido`), el registro del hito `APOYO_SOLICITADO`, la verificación RBAC de servidor (`reportes:crear`), la emisión WebSocket de la alerta visual prioritaria `mision:apoyo_solicitado` hacia la sala `encargado` del Centro de Mando (`sgrai-api`) y la visualización del badge `'Apoyo Solicitado'` en la tarjeta Kanban (`sgrai-web`) residen en el backend y en el cliente central.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), el alcance verificado en la rama `feature/h44-solicitar-apoyo-adicional-terreno` comprende:

- Despliegue del componente `<SolicitudApoyoCuadrillaCard />` dentro de la sección desplegable **"Solicitar Apoyo Adicional"** en `/cuadrilla/misiones/[id]`, restringido a misiones en estado activo (`EN_CURSO`) y operadores `DELEGADO_CUADRILLA` con permiso `reportes:crear`, manteniendo el historial previo accesible en modo solo lectura al finalizar.
- Casilla destacada **"Requiere apoyo adicional"**, casilla secundaria **"Requiere cuadrilla adicional"** (restablecida al desmarcar la primera), campo condicional **"Detalle de apoyo requerido"** (`detalle_apoyo_requerido`, entre `5` y `1000` caracteres útiles) y campos opcionales (`resumenTecnico`, `observaciones`), validados mediante Zod (`solicitudApoyoSchema`).
- Invocación tipada al endpoint `POST /api/misiones/{id}/apoyo` mediante `apiClient` (`openapi-fetch`) sobre tipos generados (`SolicitarApoyoMisionInput` y `SolicitarApoyoMisionResponse` en `src/types/api-generated.d.ts`).
- Operación **Offline-First** con almacenamiento optimista en IndexedDB (`solicitudesApoyoLocales`), encolamiento `SOLICITAR_APOYO` en `outbox` preservando múltiples envíos consecutivos en orden FIFO, drenado y rollback consistente en `useConnectivity` (incluyendo manejo `401` y notificación `sgrai:sync-error`), consolidación sin duplicados (`obtenerSolicitudesApoyoMision`), pruebas Vitest y documentación técnica y manual H44.

---

## 1. Resumen Ejecutivo

En la auditoría inicial realizada el `06/12/2026 01:17 -03:00` se identificaron **4 defectos** (**`1` Crítico, `2` Altos y `1` Medio**): divergencia severa y credenciales `DEV_PATRULLA_TOKEN` heredadas respecto a `origin/develop` (`BUG-H44-PWA-03`), pérdida silenciosa de múltiples solicitudes `SOLICITAR_APOYO` offline y reseteo prematuro de `sincronizacionPendiente` (`BUG-H44-PWA-01`), reversión parcial de banderas optimistas ante rechazo diferido `403`/`409`, ausencia de corte `401` en `useConnectivity` y rechazo terminal de `408`/`429` (`BUG-H44-PWA-02`), además de `3` advertencias ESLint, manejo incompleto de `ACK_NOTIFICACION`, feedback residual en tarjeta y brechas de pruebas y métricas (`BUG-H44-PWA-04`).

Tras la integración de `origin/develop` (`merge(pwa): integrar origin/develop, sincronizar OpenAPI y corregir BUG-H44-PWA-03`) y la aplicación de las correcciones (`fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04`), se ejecutó el ciclo completo de **Re-Test el `06/12/2026 20:27 - 20:31 -03:00`**, confirmando la **resolución integral de los 4 defectos sin regresiones**:

1. **`BUG-H44-PWA-03` (CORREGIDO):** La rama integró `origin/develop` con **0 conflictos pendientes** al simular `git merge-tree --write-tree HEAD origin/develop` (árbol `00c273b82bc1ab4411c519af72152c0cfe7a7663`), eliminó completamente `DEV_PATRULLA_TOKEN` y `DEV_PATRULLA_USER_ID` en `src/lib/api/client.ts` y servicios de patrulla, sincronizó `src/types/api-generated.d.ts` y erradicó todas las aserciones `as never` en archivos de producción (`0` coincidencias fuera de `*.test.*`).
2. **`BUG-H44-PWA-01` (CORREGIDO):** `encolarAccionOutbox()` (`src/services/offlineQueue.ts:487-520`) exime `'SOLICITAR_APOYO'` de la sobrescritura por `(tipo, url)`, asigna timestamp monotónico FIFO y deduplica únicamente por coincidencia exacta de `_localId`; `obtenerDetalleMision()` y `sincronizarMisiones()` (`src/services/misionesService.ts:563-696, 888-900`) conservan `sincronizacionPendiente: true` ante misiones `EN_CURSO` con `SOLICITAR_APOYO` pendiente en `outbox` o ítems con `sincronizado === false`, validado por nuevas pruebas en `offlineQueue.test.ts` (`16/16`) y `misionesService.test.ts` (`52/52`).
3. **`BUG-H44-PWA-02` (CORREGIDO):** `solicitudApoyoService.ts:342` excluye `408` y `429` de errores terminales enrutándolos a la cola offline (`solicitudApoyoService.test.ts`, `7/7`); `useConnectivity.ts` (`L47-87, 288-292, 997-1071`) inyecta `x-user-id` desde JWT, detiene la cola con `handleUnauthorizedSession()` ante `401`, elimina el ítem rechazado del `outbox`, recalcula `requiereApoyoAdicional`, `requiereCuadrillaAdicional` y `ultimoDetalleApoyoRequerido`, emite `sgrai:sync-error` y reconcilia con `obtenerDetalleMision()`, validado en `useConnectivity.test.ts` (`25/25`) y `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`).
4. **`BUG-H44-PWA-04` (CORREGIDO):** `npm run lint` cerró con **0 errores y 0 advertencias**; `useConnectivity.ts:1176-1214` persiste el estado local en `guardarNotificacionLocal` para `ACK_NOTIFICACION`; `SolicitudApoyoCuadrillaCard.tsx:70-78` limpia `feedback` incondicionalmente al desmarcar la casilla; `docs/qa/matrices/matriz-pruebas-terreno.md:38-40`, `docs/design/components.md:95` y `docs/api/contratos-terreno.md:395-419` quedaron alineados con la implementación y las métricas vigentes (`83` suites, `537` pruebas).

| Indicador / Verificación | Auditoría Inicial (`06/12/2026 01:17`) | Re-Test Final (`06/12/2026 20:31`) | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-44 PWA) | `15` casos (`4` `ABIERTO`, `11` `APROBADO`) | **`15` casos (`4` `CORREGIDO`, `11` `APROBADO`)** | `100%` de casos ejecutados y aprobados sin observaciones abiertas |
| Defectos abiertos por severidad | `1` Crítico, `2` Altos, `1` Medio | **`0` abiertos** (`1` Crítico, `2` Altos, `1` Medio cerrados) | Todos los hallazgos verificados en código, tests y documentación |
| Suite automatizada completa (`npm test -- --run`) | `75` archivos / `405` tests (`17.29s`) | **`83` archivos / `537` tests (`17.80s`)** | `100%` aprobada (`537 passed`) tras integrar `develop` y fixes H44 |
| Subconjunto dirigido HU-44 (`npx vitest run`) | `6` archivos / `35` tests (`3.83s`) | **`7` archivos / `114` tests (`5.19s`)** | `solicitudApoyo` (`4`), `offlineQueue` (`16`), `solicitudApoyoService` (`7`), `misionesService` (`52`), `useConnectivity` (`25`), `SolicitudApoyoCuadrillaCard` (`7`), `CuadrillaSolicitudApoyo` (`3`) |
| Análisis estático ESLint (`npm run lint`) | **OBSERVADO** (`0` errores, `3` advertencias) | **APROBADO (`0` errores, `0` advertencias)** | Limpieza verificada en `EvaluacionReporteCierreCard.tsx` y toda la rama |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores) | **APROBADO (`0` errores, exit `0`)** | `0` aserciones `as never` en archivos de producción |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | **APROBADO (`exit 0`, `8/8` estáticas, `9` rutas)** | Next.js `16.3.4` Webpack (`4.7s`), TS `5.1s`, Noto Sans auto-alojada |
| Verificación estática de seguridad e integración | **OBSERVADO** (`DEV_PATRULLA_TOKEN` + `30+` conflictos) | **APROBADO (`0` tokens bypass, `0` conflictos)** | `git merge-tree` limpio con `origin/develop`; `0` emojis; `0` `next/font/google` |
| Verificación HTTP en vivo (`next start -p 3003`) | **APROBADO** (`307`/`200` y assets PWA `200 OK`) | **APROBADO (`307`/`200` y assets PWA `200 OK`)** | `307` sin cookie a `/terreno/login`; `200 OK` con cookie; `Service-Worker-Allowed: /terreno` |

---

## 2. Registro Técnico de Defectos

### `BUG-H44-PWA-03` — Divergencia severa respecto a `origin/develop` con colisiones masivas de fusión, presencia de `DEV_PATRULLA_TOKEN` y aserción `as never`
- **Severidad:** **Crítica** (Seguridad RBAC / Regresión de Integración Gitflow / Bloqueante de Merge)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `06/12/2026 20:28 -03:00`)
- **Archivos afectados:**
  - `src/lib/api/client.ts` (`L1–87`), `src/types/api-generated.d.ts`
  - `src/services/tipologiaService.ts`, `src/services/reporteVerificacionService.ts`, `src/services/prioridadService.ts`
  - `src/services/misionesService.ts` (`L240–310`)
- **Hallazgo inicial (`06/12/2026 01:12`):**
  La rama conservaba `DEV_PATRULLA_TOKEN` / `DEV_PATRULLA_USER_ID` en `src/lib/api/client.ts` y servicios de patrulla, mantenía una aserción `as never` en `misionesService.ts:257`, y presentaba más de `30` archivos en conflicto al simular fusión contra `origin/develop`.
- **Verificación de corrección en Re-Test (`06/12/2026 20:28`):**
  1. Integración completa de `origin/develop` (`merge(pwa): integrar origin/develop, sincronizar OpenAPI y corregir BUG-H44-PWA-03`), logrando `0` conflictos en `git merge-tree --write-tree HEAD origin/develop` (`00c273b82bc1ab4411c519af72152c0cfe7a7663`).
  2. Eliminación total de `DEV_PATRULLA_TOKEN` y `DEV_PATRULLA_USER_ID` en `src/` (`OK: sin tokens bypass`), quedando únicamente autenticación JWT real mediante `extractUserIdFromJwt` y `handleUnauthorizedSession` en `src/lib/api/client.ts`.
  3. Eliminación de `as never` en `src/services/misionesService.ts` (`0` ocurrencias de `as never` en archivos productivos de `src/`).

---

### `BUG-H44-PWA-01` — Pérdida silenciosa de múltiples solicitudes de apoyo offline en `encolarAccionOutbox` y reseteo prematuro de `sincronizacionPendiente`
- **Severidad:** **Alta** (Pérdida de Datos Operativos Offline-First / Integridad de Cola IndexedDB)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `06/12/2026 20:29 -03:00`)
- **Archivos afectados:**
  - `src/services/offlineQueue.ts` (`L54–57`, `L468–530`)
  - `src/services/misionesService.ts` (`L563–696`, `L888–900`, `L1384–1429`)
  - `src/services/__tests__/offlineQueue.test.ts` (`L509–543`), `src/services/__tests__/misionesService.test.ts` (`L2696–2777`)
- **Hallazgo inicial (`06/12/2026 01:13`):**
  `encolarAccionOutbox()` sobrescribía solicitudes `SOLICITAR_APOYO` consecutivas de una misma misión por compartir `(tipo, url)`, y `obtenerDetalleMision()` / `sincronizarMisiones()` limpiaban `sincronizacionPendiente: false` cuando la misión estaba en `EN_CURSO`.
- **Verificación de corrección en Re-Test (`06/12/2026 20:29`):**
  1. `offlineQueue.ts:487-520` exceptúa `'SOLICITAR_APOYO'` de la sobrescritura por `(tipo, url)`, asigna timestamp monotónico (`generarTimestampMonotonico`) y solo deduplica si coincide `payload._localId` sin alterar su posición FIFO. Verificado en `offlineQueue.test.ts` (`16/16` tests aprobados).
  2. `misionesService.ts:563-696, 888-900` introduce `tieneSolicitudesApoyoPendientes()`, incluye `'SOLICITAR_APOYO'` en `obtenerReferenciasOutboxPendientes()` e incorpora `EN_CURSO` y `EN_TERRENO` en `estadoPermiteOptimista`, manteniendo `sincronizacionPendiente: true` sin sobrescribir `reportesTerreno` remotos. Verificado en `misionesService.test.ts` (`52/52` tests aprobados).

---

### `BUG-H44-PWA-02` — Reversión incompleta ante rechazo diferido `403`/`409`, ausencia de expiración `401` en `useConnectivity` y clasificación errónea de `408`/`429`
- **Severidad:** **Alta** (Consistencia Offline-First / Manejo de Errores HTTP y Sesión JWT)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `06/12/2026 20:29 -03:00`)
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts` (`L47–87`, `L288–292`, `L997–1071`, `L1234–1237`)
  - `src/services/solicitudApoyoService.ts` (`L342–347`)
  - `src/components/misiones/SolicitudApoyoCuadrillaCard.tsx` (`L80–110`)
  - `src/hooks/__tests__/useConnectivity.test.ts` (`L828–854`, `L1476–1657`), `src/services/__tests__/solicitudApoyoService.test.ts` (`L272–308`), `src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx` (`L284–324`)
- **Hallazgo inicial (`06/12/2026 01:14`):**
  Ante rechazos terminales diferidos `403`/`409` de `SOLICITAR_APOYO`, `useConnectivity` dejaba activas las banderas optimistas sin alertar a la UI; no cortaba la sincronización al recibir `401 Unauthorized`; omitía `x-user-id` derivado del JWT; y `solicitudApoyoService.ts:342` trataba `408`/`429` como fallos terminales.
- **Verificación de corrección en Re-Test (`06/12/2026 20:29`):**
  1. `solicitudApoyoService.ts:342` excluye `408` y `429` del bloque terminal (`status >= 400 && status < 500 && status !== 408 && status !== 429`), encolando offline ambos códigos (`solicitudApoyoService.test.ts`, `7/7` aprobados).
  2. `useConnectivity.ts` inyecta `Authorization` y `x-user-id` con `extractUserIdFromJwt(token)`, detiene la cola llamando `handleUnauthorizedSession()` ante `401` (`sesionExpiradaRef.current = true`), y en rechazo terminal de `SOLICITAR_APOYO` elimina la acción de `outbox`, filtra `_localId`, recalcula `requiereApoyoAdicional`, `requiereCuadrillaAdicional` y `ultimoDetalleApoyoRequerido`, emite `sgrai:sync-error` (consumido por `SolicitudApoyoCuadrillaCard.tsx:80-110`) y reconcilia mediante `obtenerDetalleMision()`. Verificado en `useConnectivity.test.ts` (`25/25`) y `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`).

---

### `BUG-H44-PWA-04` — Manejador incompleto de `ACK_NOTIFICACION`, feedback residual en tarjeta, `3` warnings ESLint y brechas de pruebas/métricas
- **Severidad:** **Media** (Calidad Estática / Cobertura de Pruebas / Offline-First / Documentación)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `06/12/2026 20:30 -03:00`)
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts` (`L1176–1214`), `src/components/misiones/SolicitudApoyoCuadrillaCard.tsx` (`L70–78`), `src/components/misiones/EvaluacionReporteCierreCard.tsx`
  - `src/hooks/__tests__/useConnectivity.test.ts` (`L1659–1750`), `src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx` (`L239–282`)
  - `docs/qa/matrices/matriz-pruebas-terreno.md` (`L38–40`), `docs/design/components.md` (`L95`), `docs/api/contratos-terreno.md` (`L395–419`)
- **Hallazgo inicial (`06/12/2026 01:15`):**
  Faltaba actualizar almacenamiento local para `ACK_NOTIFICACION`, persistía mensaje de feedback al desmarcar apoyo adicional en `SolicitudApoyoCuadrillaCard.tsx`, existían `3` warnings ESLint en `EvaluacionReporteCierreCard.tsx`, faltaban pruebas de reversión/offline/UI y `matriz-pruebas-terreno.md` junto a `components.md` estaban desactualizados.
- **Verificación de corrección en Re-Test (`06/12/2026 20:30`):**
  1. `npm run lint` finaliza con `0` errores y `0` advertencias.
  2. `useConnectivity.ts:1176-1214` actualiza `guardarNotificacionLocal` tras procesar `ACK_NOTIFICACION` (`useConnectivity.test.ts:1659-1750`, cubierto en `-t "ACK_NOTIFICACION"`).
  3. `SolicitudApoyoCuadrillaCard.tsx:70-78` ejecuta `setFeedback(null)` incondicionalmente en `handleToggleApoyo` (`SolicitudApoyoCuadrillaCard.test.tsx:239-282`).
  4. `docs/qa/matrices/matriz-pruebas-terreno.md:38-40` actualiza el conteo exacto (`83` suites, `537` pruebas, `100%`), `docs/design/components.md:95` documenta `"Requiere cuadrilla adicional"` y `sgrai:sync-error`, y `docs/api/contratos-terreno.md §2.9` incorpora el contrato y flujo Offline-First de HU-44.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H44-PWA-03` | Divergencia severa respecto a `origin/develop` con colisiones masivas de fusión, presencia de `DEV_PATRULLA_TOKEN` y aserción `as never` | Seguridad / Integración Gitflow | Sistema / Estática | Crítica | Rama `feature/h44-solicitar-apoyo-adicional-terreno` comparada contra `origin/develop` | `rg -n DEV_PATRULLA_TOKEN src/`, `rg -n "as never" src/ --glob "!*.test.*"`, `git merge-tree --write-tree HEAD origin/develop` | Ausencia total de tokens estáticos de bypass, cero aserciones `as never` en producción y fusión limpia con `origin/develop` preservando `HU-33`/`HU-75` | Re-Test exitoso: `OK: sin tokens bypass`, `OK: 0 as never en produccion` y árbol limpio `00c273b82bc1ab4411c519af72152c0cfe7a7663` (`0` conflictos) con `origin/develop` | CORREGIDO | 06/12/2026 01:12 | 06/12/2026 20:28 | merge(pwa): integrar origin/develop, sincronizar OpenAPI y corregir BUG-H44-PWA-03 |
| `BUG-H44-PWA-01` | Pérdida silenciosa de múltiples solicitudes de apoyo offline en `encolarAccionOutbox` y reseteo prematuro de `sincronizacionPendiente` | Offline-First / Persistencia | Servicios / IndexedDB | Alta | Misión `EN_CURSO` con `navigator.onLine = false` y envío de 2 solicitudes distintas (`apoyo-local-1` y `apoyo-local-2`) | `offlineQueue.test.ts` (2 `SOLICITAR_APOYO` consecutivos) y `misionesService.test.ts` (`obtenerDetalleMision` con `SOLICITAR_APOYO` pendiente) | Ambas solicitudes permanecen en `outbox` en orden causal FIFO y `obtenerDetalleMision` preserva `sincronizacionPendiente: true` | Re-Test exitoso: `offlineQueue.test.ts` (`16/16`) confirma preservación FIFO sin sobrescritura y `misionesService.test.ts` (`52/52`) confirma `sincronizacionPendiente: true` sin pisar reportes remotos | CORREGIDO | 06/12/2026 01:13 | 06/12/2026 20:29 | fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04 |
| `BUG-H44-PWA-02` | Reversión incompleta ante rechazo diferido `403`/`409`, ausencia de expiración `401` en `useConnectivity` y clasificación errónea de `408`/`429` | Offline-First / Manejo de Errores | Hooks / Servicios | Alta | Acción `SOLICITAR_APOYO` pendiente en `outbox` o rechazo HTTP `401`/`403`/`408`/`409`/`429` | Pruebas con respuestas `409`, `403`, `401`, `408` y `429` en `solicitudApoyoService.test.ts`, `useConnectivity.test.ts` y `SolicitudApoyoCuadrillaCard.test.tsx` | Limpia banderas optimistas recalculando estado, dispara `sgrai:sync-error`, corta bucle `401` con `handleUnauthorizedSession()` y encola `408`/`429` | Re-Test exitoso: `solicitudApoyoService.test.ts` (`7/7`) encola `408`/`429`, `useConnectivity.test.ts` (`25/25`) revierte estado, reconcilia, corta `401` y `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`) muestra alerta `sgrai:sync-error` | CORREGIDO | 06/12/2026 01:14 | 06/12/2026 20:29 | fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04 |
| `BUG-H44-PWA-04` | Manejador incompleto de `ACK_NOTIFICACION`, feedback residual al desmarcar en tarjeta, `3` warnings ESLint y brechas de pruebas/métricas | Calidad / Cobertura / Documental | Estática / Componentes / Docs | Media | Ejecución de `npm run lint`, inspección de `SolicitudApoyoCuadrillaCard.tsx`, suites HU-44 y documentación | `npm run lint`, `useConnectivity.test.ts` (`ACK_NOTIFICACION` `200`/`404`/`409`), `SolicitudApoyoCuadrillaCard.test.tsx`, `matriz-pruebas-terreno.md` y `components.md` | `0` warnings ESLint, feedback limpio al desmarcar, `ACK_NOTIFICACION` con persistencia local, cobertura completa y métricas alineadas (`83` / `537`) | Re-Test exitoso: `npm run lint` con `0` errores y `0` warnings; `ACK_NOTIFICACION` y limpieza de feedback validados; `matriz-pruebas-terreno.md` actualizado (`83` suites / `537` tests) y `components.md` alineado | CORREGIDO | 06/12/2026 01:15 | 06/12/2026 20:30 | fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04 |
| `CP-H44-PWA-01` | Visibilidad inicial en misión `EN_CURSO` con permiso `reportes:crear`: casilla destacada `"Requiere apoyo adicional"` desmarcada y campo condicional oculto | Funcional / UI (CA-1) | Componentes | Crítica | Usuario `DELEGADO_CUADRILLA` con `unidadActiva: true`, permiso `reportes:crear` y misión `EN_CURSO` | `<SolicitudApoyoCuadrillaCard misionActual={misionEnCurso} />` en estado inicial | Casilla `"Requiere apoyo adicional"` renderizada, desmarcada (`checked === false`) y `"Detalle de apoyo requerido"` oculto | Verificado en Re-Test en `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`) y `CuadrillaSolicitudApoyo.test.tsx` (`3/3`): casilla destacada presente y textarea oculto inicialmente | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-02` | Despliegue condicional de `"Detalle de apoyo requerido"` (`detalle_apoyo_requerido`) al marcar la casilla y bloqueo con `< 5` caracteres útiles | Validación / UI (CA-2) | Unitaria / Componentes | Crítica | Casilla `"Requiere apoyo adicional"` activada; entradas inválidas `""` y `"abc"` / `"   abcd  "` | `solicitudApoyoSchema.safeParse(...)` y envío UI con `'abc'` | Despliega textarea con `aria-required="true"` y bloquea envío mostrando alerta `role="alert"` exigiendo mínimo `5` caracteres sin invocar API | Verificado en Re-Test: `solicitudApoyo.test.ts` (`4/4`) y `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`) confirman bloqueo estricto `< 5` caracteres | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | feat(api): agregar contrato OpenAPI, tipos y validación Zod para solicitud de apoyo adicional (HU-44) |
| `CP-H44-PWA-03` | Limpieza automática de `"Requiere cuadrilla adicional"` al desmarcar apoyo adicional y tope máximo de `1000` caracteres (`TEXTAREA_MAX`) | Validación / Regla UX | Unitaria / Componentes | Media | Casilla `"Requiere apoyo adicional"` y `"Requiere cuadrilla adicional"` marcadas; cadena de `1001` caracteres | Secuencia click marcar apoyo -> marcar cuadrilla -> desmarcar apoyo -> volver a marcar apoyo; `'a'.repeat(1001)` | `requiereCuadrillaAdicional` vuelve a `false` al desmarcar apoyo adicional; Zod rechaza `> 1000` caracteres | Verificado en Re-Test en `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`) y `solicitudApoyo.test.ts` (`4/4`) | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | feat(terreno): agregar casilla requiere cuadrilla adicional en solicitud de apoyo (HU-44) |
| `CP-H44-PWA-04` | Envío online exitoso a `POST /api/misiones/{id}/apoyo` (`201 Created`) con confirmación, actualización de badge y permanencia en estado `EN_CURSO` | Funcional / Integración (CA-3, CA-4, CA-5) | Servicios / Componentes | Crítica | `navigator.onLine = true`, misión `EN_CURSO`, detalle `"Se solicita motoniveladora y cuadrilla adicional de despeje"` y `requiereCuadrillaAdicional: true` | `apiClient.POST('/api/misiones/{id}/apoyo', { params: { path: { id } }, body: { ... } })` con respuesta `201 Created` | Envía `POST` con payload camelCase validado, persiste en IndexedDB con `sincronizado: true`, muestra `"Apoyo solicitado (1)"` y `"Cuadrilla adicional solicitada"`, y mantiene misión `EN_CURSO` | Verificado en Re-Test en `solicitudApoyoService.test.ts` (`7/7`), `SolicitudApoyoCuadrillaCard.test.tsx` (`7/7`) y `CuadrillaSolicitudApoyo.test.tsx` (`3/3`) | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-05` | Consolidación de historial remoto/local (`camelCase` y `snake_case`) sin duplicados y exclusión de reportes `VERIFICACION_CIERRE` / `EVALUACION_PRIORIDAD` | Regla de Negocio / ICS | Unitaria / Servicios | Alta | Misión con `reportesTerreno` heterogéneos (`VERIFICACION_CIERRE`, `EVALUACION_PRIORIDAD`, `SOLICITUD_APOYO`) y `solicitudesApoyoLocales` | `obtenerSolicitudesApoyoMision(mision)` con registros duplicados por `id` y reportes de patrulla con `requiereApoyoAdicional: true` | Filtra reportes de verificación/prioridad, ordena cronológicamente descendente y evita duplicar ítems sincronizados | Verificado en Re-Test: `solicitudApoyoService.test.ts` (`7/7` pruebas aprobadas) | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | fix(terreno): filtrar reportes de verificación al normalizar solicitudes de apoyo (HU-44) |
| `CP-H44-PWA-06` | Restricción RBAC (`reportes:crear`) y estado de misión (`DESPACHADA` oculto vs `COMPLETADA` historial solo lectura) | Seguridad / RBAC (CA-6) | Componentes | Crítica | Usuario sin `reportes:crear`, misión en `DESPACHADA` y misión `COMPLETADA` con historial | `CuadrillaMisionDetailPage` renderizada en `DESPACHADA`, `EN_CURSO` sin `reportes:crear` y `COMPLETADA` con historial | Oculta `"Solicitar Apoyo Adicional"` en `DESPACHADA` y sin `reportes:crear`; en `COMPLETADA` muestra historial sin formulario editable | Verificado en Re-Test: `CuadrillaSolicitudApoyo.test.tsx` (`3/3` pruebas aprobadas) | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44) |
| `CP-H44-PWA-07` | Manejo de errores terminales en servicio (`400`, `403`, `409`) y expiración `401` sin encolar mutación en `outbox` | Seguridad / Negativa (CA-6) | Servicios | Alta | `navigator.onLine = true` y respuestas API `400`, `401`, `403`, `409` | `solicitarApoyoAdicional(...)` frente a status `400`, `401`, `403` y `409` | Lanza `SolicitarApoyoServiceError`, invoca `handleUnauthorizedSession()` en `401` y nunca invoca `encolarAccionOutbox` | Verificado en Re-Test: `solicitudApoyoService.test.ts` (`7/7`) | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44) |
| `CP-H44-PWA-08` | Persistencia unitaria offline y sincronización unitaria simple (`SOLICITAR_APOYO` único) limpiando `_localId` al reconectar (`201`) | Offline-First / Sincronización | Servicios / Hooks | Crítica | Una única solicitud offline pendiente en `outbox` con `_localId: 'apoyo-local-1'` | `solicitarApoyoAdicional` offline (`navigator.onLine = false`) y `useConnectivity.sincronizar()` ante `201 Created` | Encola `SOLICITAR_APOYO` (`sincronizado: false`); al reconectar excluye `_localId` del body HTTP y marca `sincronizado: true` | Verificado en Re-Test en `solicitudApoyoService.test.ts` (`7/7`) y `useConnectivity.test.ts` (`25/25`) | APROBADO | 06/12/2026 01:16 | 06/12/2026 20:29 | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-09` | Protección perimetral en `src/proxy.ts` e infraestructura PWA (`sw.js`, `manifest.webmanifest`) en servidor productivo compilado | Seguridad / Infraestructura PWA | Sistema / HTTP | Alta | Servidor compilado ejecutándose con `npx next start -p 3003` | `GET /terreno/cuadrilla/misiones/70000000-...-0044` (sin y con cookie), `GET /terreno/sw.js` y `GET /terreno/manifest.webmanifest` | `307` hacia `/terreno/login?returnUrl=...` sin cookie; `200 OK` con cookie; `Service-Worker-Allowed: /terreno` y manifest válido `es-CL` | Verificado en vivo en Re-Test con `curl` sobre `localhost:3003`: todas las respuestas y cabeceras coinciden (`06/12/2026 20:30`) | APROBADO | 06/12/2026 01:17 | 06/12/2026 20:30 | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-10` | Compilación TypeScript (`tsc`), ESLint (`0` warnings), empaquetado (`npm run build`), diseño plano (`0px`), iconografía `lucide-react` (`0` emojis) y Noto Sans local | UI / Compilación / Estándar | Estática / Sistema | Alta | Rama `feature/h44-solicitar-apoyo-adicional-terreno` con dependencias instaladas | `npx tsc --noEmit`, `npm run lint`, `npm run build`, grep `next/font/google`, escaneo de emojis | Exit `0` en `tsc`, `lint` (`0` warnings) y `next build` (`8/8` estáticas, `9` rutas), `0` emojis, `0` `next/font/google` | Verificado en Re-Test (`tsc` `exit 0`, `lint` `0` warnings, `next build` `exit 0`, `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`) | APROBADO | 06/12/2026 01:12 | 06/12/2026 20:28 | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-11` | Contrato OpenAPI `POST /api/misiones/{id}/apoyo` y manual de usuario H44 con secciones offline y permisos del dispositivo (`AGENTS.md §5`) | Contrato OpenAPI / Documental | Documentación | Media | Archivos `src/types/api-generated.d.ts`, `docs/api/contratos-terreno.md` y `docs/manuals/H44-solicitar-apoyo-adicional-cuadrilla.md` | Revisión frente a `AGENTS.md §5`, esquemas `SolicitarApoyoMisionInput`/`Response` y `contratos-terreno.md §2.9` | Contratos generados coinciden con payload/respuestas y manual incluye pasos UI, comportamiento sin conexión y permisos | Verificado en Re-Test: manual (`51` líneas), `contratos-terreno.md §2.9`, `components.md` y `matriz-pruebas-terreno.md` alineados | APROBADO | 06/12/2026 01:13 | 06/12/2026 20:30 | docs(cuadrilla): agregar manual de usuario H44 y actualizar contratos, componentes y matriz QA |

---

## 4. Bloque TSV Consolidado (Exportable a Hoja de Cálculo)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H44-PWA-03	Divergencia severa respecto a origin/develop con colisiones masivas de fusión, presencia de DEV_PATRULLA_TOKEN y aserción as never	Seguridad / Integración Gitflow	Sistema / Estática	Crítica	Rama feature/h44-solicitar-apoyo-adicional-terreno comparada contra origin/develop	rg -n DEV_PATRULLA_TOKEN src/, rg -n "as never" src/ --glob "!*.test.*", git merge-tree --write-tree HEAD origin/develop	Ausencia total de tokens estáticos de bypass, cero aserciones as never en producción y fusión limpia con origin/develop preservando HU-33/HU-75	Re-Test exitoso: OK: sin tokens bypass, OK: 0 as never en produccion y árbol limpio 00c273b82bc1ab4411c519af72152c0cfe7a7663 (0 conflictos) con origin/develop	CORREGIDO	06/12/2026 01:12	06/12/2026 20:28	merge(pwa): integrar origin/develop, sincronizar OpenAPI y corregir BUG-H44-PWA-03
BUG-H44-PWA-01	Pérdida silenciosa de múltiples solicitudes de apoyo offline en encolarAccionOutbox y reseteo prematuro de sincronizacionPendiente	Offline-First / Persistencia	Servicios / IndexedDB	Alta	Misión EN_CURSO con navigator.onLine = false y envío de 2 solicitudes distintas (apoyo-local-1 y apoyo-local-2)	offlineQueue.test.ts (2 SOLICITAR_APOYO consecutivos) y misionesService.test.ts (obtenerDetalleMision con SOLICITAR_APOYO pendiente)	Ambas solicitudes permanecen en outbox en orden causal FIFO y obtenerDetalleMision preserva sincronizacionPendiente: true	Re-Test exitoso: offlineQueue.test.ts (16/16) confirma preservación FIFO sin sobrescritura y misionesService.test.ts (52/52) confirma sincronizacionPendiente: true sin pisar reportes remotos	CORREGIDO	06/12/2026 01:13	06/12/2026 20:29	fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04
BUG-H44-PWA-02	Reversión incompleta ante rechazo diferido 403/409, ausencia de expiración 401 en useConnectivity y clasificación errónea de 408/429	Offline-First / Manejo de Errores	Hooks / Servicios	Alta	Acción SOLICITAR_APOYO pendiente en outbox o rechazo HTTP 401/403/408/409/429	Pruebas con respuestas 409, 403, 401, 408 y 429 en solicitudApoyoService.test.ts, useConnectivity.test.ts y SolicitudApoyoCuadrillaCard.test.tsx	Limpia banderas optimistas recalculando estado, dispara sgrai:sync-error, corta bucle 401 con handleUnauthorizedSession() y encola 408/429	Re-Test exitoso: solicitudApoyoService.test.ts (7/7) encola 408/429, useConnectivity.test.ts (25/25) revierte estado, reconcilia, corta 401 y SolicitudApoyoCuadrillaCard.test.tsx (7/7) muestra alerta sgrai:sync-error	CORREGIDO	06/12/2026 01:14	06/12/2026 20:29	fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04
BUG-H44-PWA-04	Manejador incompleto de ACK_NOTIFICACION, feedback residual al desmarcar en tarjeta, 3 warnings ESLint y brechas de pruebas/métricas	Calidad / Cobertura / Documental	Estática / Componentes / Docs	Media	Ejecución de npm run lint, inspección de SolicitudApoyoCuadrillaCard.tsx, suites HU-44 y documentación	npm run lint, useConnectivity.test.ts (ACK_NOTIFICACION 200/404/409), SolicitudApoyoCuadrillaCard.test.tsx, matriz-pruebas-terreno.md y components.md	0 warnings ESLint, feedback limpio al desmarcar, ACK_NOTIFICACION con persistencia local, cobertura completa y métricas alineadas (83 / 537)	Re-Test exitoso: npm run lint con 0 errores y 0 warnings; ACK_NOTIFICACION y limpieza de feedback validados; matriz-pruebas-terreno.md actualizado (83 suites / 537 tests) y components.md alineado	CORREGIDO	06/12/2026 01:15	06/12/2026 20:30	fix(h44): resolver observaciones QA BUG-H44-PWA-01, BUG-H44-PWA-02 y BUG-H44-PWA-04
CP-H44-PWA-01	Visibilidad inicial en misión EN_CURSO con permiso reportes:crear: casilla destacada "Requiere apoyo adicional" desmarcada y campo condicional oculto	Funcional / UI (CA-1)	Componentes	Crítica	Usuario DELEGADO_CUADRILLA con unidadActiva: true, permiso reportes:crear y misión EN_CURSO	<SolicitudApoyoCuadrillaCard misionActual={misionEnCurso} /> en estado inicial	Casilla "Requiere apoyo adicional" renderizada, desmarcada (checked === false) y "Detalle de apoyo requerido" oculto	Verificado en Re-Test en SolicitudApoyoCuadrillaCard.test.tsx (7/7) y CuadrillaSolicitudApoyo.test.tsx (3/3): casilla destacada presente y textarea oculto inicialmente	APROBADO	06/12/2026 01:16	06/12/2026 20:29	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-02	Despliegue condicional de "Detalle de apoyo requerido" (detalle_apoyo_requerido) al marcar la casilla y bloqueo con < 5 caracteres útiles	Validación / UI (CA-2)	Unitaria / Componentes	Crítica	Casilla "Requiere apoyo adicional" activada; entradas inválidas "" y "abc" / "   abcd  "	solicitudApoyoSchema.safeParse(...) y envío UI con 'abc'	Despliega textarea con aria-required="true" y bloquea envío mostrando alerta role="alert" exigiendo mínimo 5 caracteres sin invocar API	Verificado en Re-Test: solicitudApoyo.test.ts (4/4) y SolicitudApoyoCuadrillaCard.test.tsx (7/7) confirman bloqueo estricto < 5 caracteres	APROBADO	06/12/2026 01:16	06/12/2026 20:29	feat(api): agregar contrato OpenAPI, tipos y validación Zod para solicitud de apoyo adicional (HU-44)
CP-H44-PWA-03	Limpieza automática de "Requiere cuadrilla adicional" al desmarcar apoyo adicional y tope máximo de 1000 caracteres (TEXTAREA_MAX)	Validación / Regla UX	Unitaria / Componentes	Media	Casilla "Requiere apoyo adicional" y "Requiere cuadrilla adicional" marcadas; cadena de 1001 caracteres	Secuencia click marcar apoyo -> marcar cuadrilla -> desmarcar apoyo -> volver a marcar apoyo; 'a'.repeat(1001)	requiereCuadrillaAdicional vuelve a false al desmarcar apoyo adicional; Zod rechaza > 1000 caracteres	Verificado en Re-Test en SolicitudApoyoCuadrillaCard.test.tsx (7/7) y solicitudApoyo.test.ts (4/4)	APROBADO	06/12/2026 01:16	06/12/2026 20:29	feat(terreno): agregar casilla requiere cuadrilla adicional en solicitud de apoyo (HU-44)
CP-H44-PWA-04	Envío online exitoso a POST /api/misiones/{id}/apoyo (201 Created) con confirmación, actualización de badge y permanencia en estado EN_CURSO	Funcional / Integración (CA-3, CA-4, CA-5)	Servicios / Componentes	Crítica	navigator.onLine = true, misión EN_CURSO, detalle "Se solicita motoniveladora y cuadrilla adicional de despeje" y requiereCuadrillaAdicional: true	apiClient.POST('/api/misiones/{id}/apoyo', { params: { path: { id } }, body: { ... } }) con respuesta 201 Created	Envía POST con payload camelCase validado, persiste en IndexedDB con sincronizado: true, muestra "Apoyo solicitado (1)" y "Cuadrilla adicional solicitada", y mantiene misión EN_CURSO	Verificado en Re-Test en solicitudApoyoService.test.ts (7/7), SolicitudApoyoCuadrillaCard.test.tsx (7/7) y CuadrillaSolicitudApoyo.test.tsx (3/3)	APROBADO	06/12/2026 01:16	06/12/2026 20:29	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-05	Consolidación de historial remoto/local (camelCase y snake_case) sin duplicados y exclusión de reportes VERIFICACION_CIERRE / EVALUACION_PRIORIDAD	Regla de Negocio / ICS	Unitaria / Servicios	Alta	Misión con reportesTerreno heterogéneos (VERIFICACION_CIERRE, EVALUACION_PRIORIDAD, SOLICITUD_APOYO) y solicitudesApoyoLocales	obtenerSolicitudesApoyoMision(mision) con registros duplicados por id y reportes de patrulla con requiereApoyoAdicional: true	Filtra reportes de verificación/prioridad, ordena cronológicamente descendente y evita duplicar ítems sincronizados	Verificado en Re-Test: solicitudApoyoService.test.ts (7/7 pruebas aprobadas)	APROBADO	06/12/2026 01:16	06/12/2026 20:29	fix(terreno): filtrar reportes de verificación al normalizar solicitudes de apoyo (HU-44)
CP-H44-PWA-06	Restricción RBAC (reportes:crear) y estado de misión (DESPACHADA oculto vs COMPLETADA historial solo lectura)	Seguridad / RBAC (CA-6)	Componentes	Crítica	Usuario sin reportes:crear, misión en DESPACHADA y misión COMPLETADA con historial	CuadrillaMisionDetailPage renderizada en DESPACHADA, EN_CURSO sin reportes:crear y COMPLETADA con historial	Oculta "Solicitar Apoyo Adicional" en DESPACHADA y sin reportes:crear; en COMPLETADA muestra historial sin formulario editable	Verificado en Re-Test: CuadrillaSolicitudApoyo.test.tsx (3/3 pruebas aprobadas)	APROBADO	06/12/2026 01:16	06/12/2026 20:29	test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44)
CP-H44-PWA-07	Manejo de errores terminales en servicio (400, 403, 409) y expiración 401 sin encolar mutación en outbox	Seguridad / Negativa (CA-6)	Servicios	Alta	navigator.onLine = true y respuestas API 400, 401, 403, 409	solicitarApoyoAdicional(...) frente a status 400, 401, 403 y 409	Lanza SolicitarApoyoServiceError, invoca handleUnauthorizedSession() en 401 y nunca invoca encolarAccionOutbox	Verificado en Re-Test: solicitudApoyoService.test.ts (7/7)	APROBADO	06/12/2026 01:16	06/12/2026 20:29	test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44)
CP-H44-PWA-08	Persistencia unitaria offline y sincronización unitaria simple (SOLICITAR_APOYO único) limpiando _localId al reconectar (201)	Offline-First / Sincronización	Servicios / Hooks	Crítica	Una única solicitud offline pendiente en outbox con _localId: 'apoyo-local-1'	solicitarApoyoAdicional offline (navigator.onLine = false) y useConnectivity.sincronizar() ante 201 Created	Encola SOLICITAR_APOYO (sincronizado: false); al reconectar excluye _localId del body HTTP y marca sincronizado: true	Verificado en Re-Test en solicitudApoyoService.test.ts (7/7) y useConnectivity.test.ts (25/25)	APROBADO	06/12/2026 01:16	06/12/2026 20:29	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-09	Protección perimetral en src/proxy.ts e infraestructura PWA (sw.js, manifest.webmanifest) en servidor productivo compilado	Seguridad / Infraestructura PWA	Sistema / HTTP	Alta	Servidor compilado ejecutándose con npx next start -p 3003	GET /terreno/cuadrilla/misiones/70000000-...-0044 (sin y con cookie), GET /terreno/sw.js y GET /terreno/manifest.webmanifest	307 hacia /terreno/login?returnUrl=... sin cookie; 200 OK con cookie; Service-Worker-Allowed: /terreno y manifest válido es-CL	Verificado en vivo en Re-Test con curl sobre localhost:3003: todas las respuestas y cabeceras coinciden (06/12/2026 20:30)	APROBADO	06/12/2026 01:17	06/12/2026 20:30	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-10	Compilación TypeScript (tsc), ESLint (0 warnings), empaquetado (npm run build), diseño plano (0px), iconografía lucide-react (0 emojis) y Noto Sans local	UI / Compilación / Estándar	Estática / Sistema	Alta	Rama feature/h44-solicitar-apoyo-adicional-terreno con dependencias instaladas	npx tsc --noEmit, npm run lint, npm run build, grep next/font/google, escaneo de emojis	Exit 0 en tsc, lint (0 warnings) y next build (8/8 estáticas, 9 rutas), 0 emojis, 0 next/font/google	Verificado en Re-Test (tsc exit 0, lint 0 warnings, next build exit 0, EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts)	APROBADO	06/12/2026 01:12	06/12/2026 20:28	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-11	Contrato OpenAPI POST /api/misiones/{id}/apoyo y manual de usuario H44 con secciones offline y permisos del dispositivo (AGENTS.md §5)	Contrato OpenAPI / Documental	Documentación	Media	Archivos src/types/api-generated.d.ts, docs/api/contratos-terreno.md y docs/manuals/H44-solicitar-apoyo-adicional-cuadrilla.md	Revisión frente a AGENTS.md §5, esquemas SolicitarApoyoMisionInput/Response y contratos-terreno.md §2.9	Contratos generados coinciden con payload/respuestas y manual incluye pasos UI, comportamiento sin conexión y permisos	Verificado en Re-Test: manual (51 líneas), contratos-terreno.md §2.9, components.md y matriz-pruebas-terreno.md alineados	APROBADO	06/12/2026 01:13	06/12/2026 20:30	docs(cuadrilla): agregar manual de usuario H44 y actualizar contratos, componentes y matriz QA
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable

### 5.1 Suite completa y subconjunto dirigido de HU-44 (Vitest — Re-Test)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada en Re-Test (`06/12/2026 20:27`):

```text
 Test Files  83 passed (83)
      Tests  537 passed (537)
   Start at  20:27:19
   Duration  17.80s (transform 7.53s, setup 21.38s, collect 40.89s, tests 41.10s, environment 99.42s, prepare 11.20s)
```

*(Auditoría inicial `06/12/2026 01:11`: `75` archivos / `405` pruebas en `17.29s`).*

Ejecutar los `7` archivos directamente vinculados con HU-44, reconciliación de misiones y cola offline:

```bash
npx vitest run \
  src/lib/validations/__tests__/solicitudApoyo.test.ts \
  src/services/__tests__/solicitudApoyoService.test.ts \
  src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaSolicitudApoyo.test.tsx" \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/services/__tests__/offlineQueue.test.ts \
  src/services/__tests__/misionesService.test.ts
```

Salida observada en Re-Test (`06/12/2026 20:29`):

```text
 ✓ src/lib/validations/__tests__/solicitudApoyo.test.ts (4 tests) 14ms
 ✓ src/services/__tests__/offlineQueue.test.ts (16 tests) 130ms
 ✓ src/services/__tests__/solicitudApoyoService.test.ts (7 tests) 30ms
 ✓ src/services/__tests__/misionesService.test.ts (52 tests) 145ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (25 tests) 343ms
 ✓ src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx (7 tests) 624ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaSolicitudApoyo.test.tsx (3 tests) 403ms

 Test Files  7 passed (7)
      Tests  114 passed (114)
   Start at  20:29:36
   Duration  5.19s (transform 4.19s, setup 2.39s, collect 9.11s, tests 1.69s, environment 8.37s, prepare 1.34s)
```

### 5.2 Ejecución filtrada por nombre de bloque (`npm test -- -t "..."` — Re-Test)

```bash
npm test -- -t "solicitudApoyo"
npm test -- -t "SolicitudApoyoCuadrillaCard"
npm test -- -t "Solicitud de Apoyo Adicional"
npm test -- -t "SOLICITAR_APOYO"
npm test -- -t "ACK_NOTIFICACION"
```

Salidas observadas en Re-Test (`06/12/2026 20:29 - 20:30`):

- `-t "solicitudApoyo"`: `Test Files  2 passed | 81 skipped (83)`, `Tests  11 passed | 526 skipped (537)` (`12.76s`).
- `-t "SolicitudApoyoCuadrillaCard"`: `Test Files  1 passed | 82 skipped (83)`, `Tests  7 passed | 530 skipped (537)` (`14.20s`).
- `-t "Solicitud de Apoyo Adicional"`: `Test Files  1 passed | 82 skipped (83)`, `Tests  3 passed | 534 skipped (537)` (`14.94s`).
- `-t "SOLICITAR_APOYO"`: `Test Files  4 passed | 79 skipped (83)`, `Tests  4 passed | 533 skipped (537)` (`18.23s`).
- `-t "ACK_NOTIFICACION"`: `Test Files  1 passed | 82 skipped (83)`, `Tests  1 passed | 536 skipped (537)` (`11.66s`).

### 5.3 Verificación de tipos TypeScript, ESLint y Build de producción (Re-Test)

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Salidas observadas en Re-Test (`06/12/2026 20:27 - 20:28`):

- `npx tsc --noEmit`: exit code `0` (`0` errores).
- `npm run lint`: exit code `0` (`0` errores, `0` advertencias; subsanadas las `3` advertencias previas de `EvaluacionReporteCierreCard.tsx`).
- `npm run build` (Next.js `16.3.4` Webpack): exit code `0`, `✓ Compiled successfully in 4.7s`, `✓ Finished TypeScript in 5.1s`, `✓ Generating static pages using 11 workers (8/8) in 624ms` (`9` rutas generadas).

### 5.4 Verificaciones estáticas e integración con `origin/develop` (Re-Test)

```bash
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "^(<<<<<<<|=======|>>>>>>>)" src docs public || echo "OK: sin marcadores conflicto"
rg -n "as never" src/ --glob "!*__tests__*" --glob "!*.test.*" || echo "OK: 0 as never en produccion"
rg -n "DEV_PATRULLA_TOKEN|DEV_PATRULLA_USER_ID" src/ || echo "OK: sin tokens bypass"
git merge-tree --write-tree HEAD origin/develop
```

Salidas observadas en Re-Test (`06/12/2026 20:27 - 20:29`):

- `OK: sin Google Fonts`
- `OK: sin marcadores conflicto`
- `OK: 0 as never en produccion`
- `OK: sin tokens bypass`
- Escaneo regex de emojis Unicode en `src/`: `EMOJI_CHECK_DONE hits=0`.
- `git merge-tree --write-tree HEAD origin/develop` -> `00c273b82bc1ab4411c519af72152c0cfe7a7663` (`0` conflictos respecto a `origin/develop`).

### 5.5 Verificación HTTP en vivo contra `sgrai-pwa` (`http://localhost:3003`) y contratos `sgrai-api`

Iniciar el servidor compilado en puerto temporal `3003`:

```bash
npx next start -p 3003
```

1. **Acceso sin cookie de sesión a detalle de misión de cuadrilla (esperado `307 Temporary Redirect`):**

```bash
curl -i -s "http://localhost:3003/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000044"
```

Respuesta HTTP real observada en Re-Test (`06/12/2026 20:30`):

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000044
Date: Sun, 06 Dec 2026 23:30:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

2. **Acceso autenticado con cookie `sgrai_auth_token` al detalle de cuadrilla (esperado `200 OK`):**

```bash
curl -i -s \
  -H "Cookie: sgrai_auth_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEifQ.sig" \
  "http://localhost:3003/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000044"
```

Respuesta HTTP real observada en Re-Test (`06/12/2026 20:30`):

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Sun, 06 Dec 2026 23:30:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

3. **Verificación de Service Worker y Web App Manifest:**

```bash
curl -i -s "http://localhost:3003/terreno/sw.js"
curl -i -s "http://localhost:3003/terreno/manifest.webmanifest"
```

Respuestas HTTP reales observadas en Re-Test (`06/12/2026 20:30`):

```http
HTTP/1.1 200 OK
Content-Type: application/javascript; charset=utf-8
Service-Worker-Allowed: /terreno
Cache-Control: no-cache, no-store, must-revalidate
X-Content-Type-Options: nosniff
```

```json
{"name":"SGRAI — App Terreno","short_name":"SGRAI Terreno","description":"Aplicación de terreno (PWA) para Patrulla Verificadora y Delegado de Cuadrilla, Municipalidad de Valdivia.","id":"/terreno","start_url":"/terreno","scope":"/","display":"standalone","orientation":"portrait-primary","background_color":"#ECEFF3","theme_color":"#14505A","lang":"es-CL"}
```

4. **Comandos cURL de contrato para integración con `sgrai-api` (`http://localhost:4001`):**

*(Durante la ejecución de esta auditoría sobre el cliente `sgrai-pwa`, el servicio `sgrai-api` en `localhost:4001` no formó parte del entorno local aislado, por lo que estos comandos replican el contrato `POST /api/misiones/{id}/apoyo` validado contra `src/types/api-generated.d.ts` y `docs/api/contratos-terreno.md §2.9` para pruebas integradas de sistema).*

```bash
# 1. Autenticación de Delegado de Cuadrilla con permiso reportes:crear (H59)
TOKEN=$(curl -s -X POST http://localhost:4001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"cuadrilla@valdivia.cl","password":"Password123!"}' | jq -r '.data.token // .token')

# 2. Caso negativo: petición sin token JWT (esperado: 401 Unauthorized)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/apoyo" \
  -H "Content-Type: application/json" \
  -d '{"requiereApoyoAdicional":true,"detalleApoyoRequerido":"Se solicita motoniveladora y cuadrilla adicional"}'

# 3. Caso negativo: apoyo marcado sin detalle mínimo de 5 caracteres (esperado: 400 Bad Request)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/apoyo" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"requiereApoyoAdicional":true,"detalleApoyoRequerido":"abc"}'

# 4. Caso negativo RBAC: usuario sin permiso reportes:crear o cuadrilla ajena (esperado: 403 Forbidden)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/apoyo" \
  -H "Authorization: Bearer ${TOKEN_SIN_PERMISO}" \
  -H "Content-Type: application/json" \
  -d '{"requiereApoyoAdicional":true,"detalleApoyoRequerido":"Se solicita camión grúa adicional"}'

# 5. Caso positivo: solicitud de apoyo válida con cuadrilla adicional (esperado: 201 Created)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/apoyo" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"requiereApoyoAdicional":true,"requiereCuadrillaAdicional":true,"detalleApoyoRequerido":"Se solicita motoniveladora y cuadrilla adicional de despeje","resumenTecnico":"Corte total de calzada","observaciones":"Acceso por calle lateral sur"}'

# 6. Caso negativo de ciclo de vida: misión en estado COMPLETADA o DESPACHADA (esperado: 409 Conflict)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_COMPLETADA_ID}/apoyo" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"requiereApoyoAdicional":true,"detalleApoyoRequerido":"Se solicita bomba extractora adicional"}'
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (HU-44) | Responsabilidad Arquitectónica | Cobertura Verificada en `sgrai-pwa` | Estado | Referencia |
|---|---|---|---|---|
| **CA-1:** En el formulario de reporte de terreno de la PWA debe existir una casilla destacada `'Requiere apoyo adicional'` | `sgrai-pwa` (`SolicitudApoyoCuadrillaCard`, `CuadrillaMisionDetailPage`) | Casilla táctil `>= 56px` en bloque `"Solicitar Apoyo Adicional"` durante `EN_CURSO` (`CP-H44-PWA-01`); limpieza incondicional de `feedback` verificada al desmarcar (`BUG-H44-PWA-04` corregido) | **Aprobado (PWA)** | `CP-H44-PWA-01`, `BUG-H44-PWA-04` |
| **CA-2:** Al marcar la casilla, desplegar obligatoriamente `'Detalle de apoyo requerido'` (`detalle_apoyo_requerido`, mínimo `5` caracteres) | `sgrai-pwa` (`solicitudApoyoSchema`, `SolicitudApoyoCuadrillaCard`) | Panel condicional con `textarea[name="detalle_apoyo_requerido"]`, validación Zod `>= 5` y `<= 1000` caracteres (`CP-H44-PWA-02`, `CP-H44-PWA-03`) | **Aprobado (PWA)** | `CP-H44-PWA-02`, `CP-H44-PWA-03` |
| **CA-3:** Al guardar el reporte, persistir en `reporte_terreno` los campos `requiere_apoyo_adicional = true` y `detalle_apoyo_requerido` | `sgrai-api` (migración `027` y endpoint `POST /api/misiones/{id}/apoyo`) + `sgrai-pwa` (`solicitudApoyoService`, `offlineQueue`, `useConnectivity`) | Envío online (`201`) verificado (`CP-H44-PWA-04`), cola Offline-First FIFO sin sobrescritura (`BUG-H44-PWA-01`), encolamiento `408`/`429` y reversión completa con `sgrai:sync-error` ante rechazo diferido (`BUG-H44-PWA-02`) | **Aprobado (PWA)** | `CP-H44-PWA-04`, `CP-H44-PWA-08`, `BUG-H44-PWA-01`, `BUG-H44-PWA-02` |
| **CA-4:** Emitir alerta visual prioritaria en tiempo real hacia la sala `encargado` del Centro de Mando | `sgrai-api` (`mision:apoyo_solicitado`) + `sgrai-web` + `sgrai-pwa` (`useTerrenoSocket`, `useConnectivity`) | Emisión hacia sala `encargado` corresponde a `sgrai-api`; `sgrai-pwa` confirma envío al operador, integra listeners sin conflictos con `origin/develop` (`BUG-H44-PWA-03`) y persiste `ACK_NOTIFICACION` en IndexedDB (`BUG-H44-PWA-04`) | **Aprobado (PWA)** | `CP-H44-PWA-04`, `BUG-H44-PWA-03`, `BUG-H44-PWA-04` |
| **CA-5:** Mostrar badge destacado `'Apoyo Solicitado'` en tarjeta Kanban del incidente | `sgrai-web` (tablero Kanban) + `sgrai-api` + `sgrai-pwa` (indicadores locales equivalentes) | Renderizado Kanban corresponde a `sgrai-web`; en `sgrai-pwa` se despliegan chips `"Apoyo Solicitado"` y `"Cuadrilla adicional solicitada"` manteniendo la misión `EN_CURSO` (`CP-H44-PWA-04`, `CP-H44-PWA-05`) | **Aprobado (PWA)** | `CP-H44-PWA-04`, `CP-H44-PWA-05` |
| **CA-6:** El endpoint debe requerir el permiso RBAC `reportes:crear` | `sgrai-api` (guard RBAC) + `sgrai-pwa` (`CuadrillaMisionDetailPage`, `solicitudApoyoService`, `useConnectivity`) | UI restringida por `tienePermiso('reportes:crear')` (`CP-H44-PWA-06`), rechazo `403` sin encolar (`CP-H44-PWA-07`), protección de rutas `proxy.ts` (`CP-H44-PWA-09`), corte `401` en `useConnectivity` y eliminación de `DEV_PATRULLA_TOKEN` (`BUG-H44-PWA-03`) | **Aprobado (PWA)** | `CP-H44-PWA-06`, `CP-H44-PWA-07`, `CP-H44-PWA-09`, `BUG-H44-PWA-02`, `BUG-H44-PWA-03` |
| **Calidad, Integración Gitflow, Linter y Documentación (`AGENTS.md`)** | `sgrai-pwa` | `83` suites (`537` tests) al `100%`, `tsc` y `next build` exit `0`, `0` warnings ESLint, `0` conflictos con `origin/develop`, `0` `as never` en producción, `0` emojis, Noto Sans local y manual/documentos alineados | **Aprobado** | `CP-H44-PWA-10`, `CP-H44-PWA-11`, `BUG-H44-PWA-03`, `BUG-H44-PWA-04` |
