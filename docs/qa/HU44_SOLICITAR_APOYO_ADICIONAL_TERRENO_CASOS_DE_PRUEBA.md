# Auditoría Técnica y Matriz de Casos de Prueba — HU-[44]: Solicitud de Apoyo Adicional en Terreno por Delegado de Cuadrilla (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h44-solicitar-apoyo-adicional-terreno`  
**Historia de Usuario:** HU-[44] — Indicar en el reporte de terreno si se requiere apoyo adicional de recursos materiales o humanos, especificando las necesidades  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría:** `06/12/2026 01:17 -03:00`  
**Fecha y Hora de Ciclo Re-Test Final:** `(Pendiente)`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, ESLint 9, IndexedDB `idb` 8.0.2, `openapi-fetch` 0.17.0  
**Dictamen de Auditoría:** **OBSERVADO / NO APTO PARA INTEGRACIÓN EN `develop` (`4` defectos abiertos: `1` Crítico, `2` Altos, `1` Medio; `11` casos base aprobados de `15` casos totales)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades establecida en la arquitectura del sistema SGRAI (`AGENTS.md §1`), la migración de base de datos en PostgreSQL (`detalle_apoyo_requerido` en `reporte_terreno`), la persistencia transaccional (`requiere_apoyo_adicional = true` y `detalle_apoyo_requerido`), el registro del hito `APOYO_SOLICITADO`, la verificación RBAC de servidor (`reportes:crear`), la emisión WebSocket de la alerta visual prioritaria `mision:apoyo_solicitado` hacia la sala `encargado` del Centro de Mando (`sgrai-api`) y la visualización del badge `'Apoyo Solicitado'` en la tarjeta Kanban (`sgrai-web`) residen en el backend y en el cliente central.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), el alcance verificado en la rama `feature/h44-solicitar-apoyo-adicional-terreno` comprende:

- Despliegue del componente `<SolicitudApoyoCuadrillaCard />` dentro de la sección desplegable **"Solicitar Apoyo Adicional"** en `/cuadrilla/misiones/[id]`, restringido a misiones en estado activo (`EN_CURSO`) y operadores `DELEGADO_CUADRILLA` con permiso `reportes:crear`, manteniendo el historial previo accesible en modo solo lectura al finalizar.
- Casilla destacada **"Requiere apoyo adicional"**, casilla secundaria **"Requiere cuadrilla adicional"** (restablecida al desmarcar la primera), campo condicional **"Detalle de apoyo requerido"** (`detalle_apoyo_requerido`, $\ge 5$ y $\le 1000$ caracteres) y campos opcionales (`resumenTecnico`, `observaciones`), validados mediante Zod (`solicitudApoyoSchema`).
- Invocación tipada al endpoint `POST /api/misiones/{id}/apoyo` mediante `apiClient` (`openapi-fetch`) sobre tipos generados (`SolicitarApoyoMisionInput` y `SolicitarApoyoMisionResponse` en `src/types/api-generated.d.ts`).
- Operación **Offline-First** con almacenamiento optimista en IndexedDB (`solicitudesApoyoLocales`), encolamiento `SOLICITAR_APOYO` en `outbox`, drenado en `useConnectivity`, consolidación e historial sin duplicados (`obtenerSolicitudesApoyoMision`), pruebas Vitest y documentación técnica y manual H44.

---

## 1. Resumen Ejecutivo

Durante la auditoría técnica inicial ejecutada el `06/12/2026` sobre la rama `feature/h44-solicitar-apoyo-adicional-terreno`, la suite automatizada Vitest (`75` archivos / `405` pruebas), la compilación TypeScript (`npx tsc --noEmit`) y el empaquetado de producción (`npm run build`) concluyeron con éxito, verificándose adecuadamente el formulario condicional, la validación Zod de $\ge 5$ caracteres, el mapeo OpenAPI y el flujo unitario de envío en línea.

Sin embargo, el análisis forense del flujo Offline-First, manejo de errores HTTP, seguridad RBAC, análisis estático e integración Git contra `origin/develop` identificó **4 defectos reales** (**`1` Crítico, `2` Altos y `1` Medio**) que impiden aprobar el Pull Request hacia `develop`:

1. **Bloqueante de Seguridad e Integración (`BUG-H44-PWA-03`):** La rama conserva las credenciales estáticas de bypass `DEV_PATRULLA_TOKEN` y `DEV_PATRULLA_USER_ID` en `src/lib/api/client.ts` y servicios de patrulla (eliminadas previamente en `develop`), mantiene una aserción `as never` en `misionesService.ts:257`, y acumula **más de 30 archivos en conflicto directo contra `origin/develop`** al partir de una base obsoleta y refactorizar/eliminar componentes compartidos sin integrar los PRs previos (`H43`, `H70`, `H68`, `H33`, `H75`).
2. **Pérdida de Datos Offline (`BUG-H44-PWA-01`):** `encolarAccionOutbox()` sobrescribe solicitudes `SOLICITAR_APOYO` previas de la misma misión por compartir URL, provocando pérdida silenciosa de refuerzos al enviar más de una solicitud sin señal y dejando banderas pendientes atascadas; adicionalmente `obtenerDetalleMision` y `sincronizarMisiones` limpian prematuramente `sincronizacionPendiente` en estado `EN_CURSO`.
3. **Inconsistencia en Reversión Offline y Sesiones Expiradas (`BUG-H44-PWA-02`):** `useConnectivity` no limpia `requiereApoyoAdicional`/`ultimoDetalleApoyoRequerido` ni notifica errores cuando el backend rechaza diferidamente un `SOLICITAR_APOYO` (`403`/`409`), omite manejo de expiración `401` durante sincronización en segundo plano y clasifica `408`/`429` como fallos terminales no reintentables en `solicitudApoyoService.ts`.
4. **Brechas en Cobertura, Linter y Documentación (`BUG-H44-PWA-04`):** `npm run lint` emite `3` advertencias en `EvaluacionReporteCierreCard.tsx`; `ACK_NOTIFICACION` carece de actualización de estado local en `useConnectivity`; persiste mensaje residual al desmarcar apoyo en `SolicitudApoyoCuadrillaCard`; faltan aserciones de regresión para rollback `409`, fallback `5xx`, múltiples solicitudes offline y error en UI; y `matriz-pruebas-terreno.md` reporta métricas desactualizadas (`394` vs `405`).

| Indicador / Verificación | Auditoría Inicial (`06/12/2026`) | Re-Test Final | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-44 PWA) | `15` casos | `(Pendiente)` | `4` defectos `ABIERTO` + `11` casos base `APROBADO` |
| Defectos abiertos por severidad | `1` Crítico, `2` Altos, `1` Medio | `(Pendiente)` | Rechazado en Code Review hasta subsanar `BUG-H44-PWA-01` .. `04` |
| Suite automatizada completa (`npm test -- --run`) | `75` archivos / `405` tests (`17.29s`) | `(Pendiente)` | `100%` pass sobre tests presentes; brechas en rollback `409`, `5xx` y múltiples envíos offline |
| Subconjunto dirigido HU-44 (`npx vitest run` 6 archivos) | `6` archivos / `35` tests (`3.83s`) | `(Pendiente)` | `solicitudApoyo` (`4`), `solicitudApoyoService` (`6`), `SolicitudApoyoCuadrillaCard` (`5`), `CuadrillaSolicitudApoyo` (`3`), `useConnectivity` (`10`), `offlineQueue` (`7`) |
| Análisis estático ESLint (`npm run lint`) | **OBSERVADO** (`0` errores, `3` advertencias) | `(Pendiente)` | `3` warnings `@typescript-eslint/no-unused-vars` en `EvaluacionReporteCierreCard.tsx` (`BUG-H44-PWA-04`) |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, exit `0`) | `(Pendiente)` | Persiste aserción `as never` heredada en `misionesService.ts:257` (`BUG-H44-PWA-03`) |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | `(Pendiente)` | Next.js 16.3.4 (Webpack) con Noto Sans auto-alojada |
| Verificación estática de seguridad e integración | **OBSERVADO** (`DEV_PATRULLA_TOKEN` + `30+` conflictos) | `(Pendiente)` | `0` emojis, `0` `next/font/google`; bypass token activo y alta divergencia vs `origin/develop` |
| Verificación HTTP en vivo (`next start -p 3003`) | **APROBADO** (`307`/`200` y assets PWA `200 OK`) | `(Pendiente)` | `307` sin cookie a `/terreno/login`; `200 OK` con cookie; `Service-Worker-Allowed: /terreno` |

---

## 2. Registro Técnico de Defectos

### `BUG-H44-PWA-03` — Divergencia severa respecto a `origin/develop` con colisiones masivas de fusión, presencia de `DEV_PATRULLA_TOKEN` y aserción `as never`
- **Severidad:** **Crítica** (Seguridad RBAC / Regresión de Integración Gitflow / Bloqueante de Merge)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/lib/api/client.ts` (líneas `5–6`)
  - `src/services/tipologiaService.ts` (líneas `2`, `100–101`), `src/services/reporteVerificacionService.ts` (`L3–4, 36–37, 421`), `src/services/prioridadService.ts` (`L3–4, 38–39, 702`)
  - `src/services/misionesService.ts` (`L257`)
  - Más de `30` archivos en conflicto al simular fusión contra `origin/develop` (`useConnectivity.ts`, `misionesService.ts`, `offlineQueue.ts`, `MisionDetalleShared.tsx`, `MisionDetailLayout.module.css`, `api-generated.d.ts`, entre otros)
- **Descripción técnica:**
  1. **Credenciales estáticas de bypass de autenticación activas:** `src/lib/api/client.ts:5-6` define `DEV_PATRULLA_TOKEN = 'dev-patrulla-token'` y `DEV_PATRULLA_USER_ID = '00000000-0000-4000-8000-000000000004'`, consumidos por `tipologiaService.ts`, `reporteVerificacionService.ts` y `prioridadService.ts` para emitir cabeceras `x-user-id` estáticas sin JWT real. Esta brecha ya había sido erradicada en `origin/develop` (`BUG-INT-PWA-07`).
  2. **Rama desfasada de `origin/develop` y refactorización incompatible:** La rama parte de una base anterior a la integración de `H43`, `H70`, `H68`, `H33` y `H75` en `origin/develop`, omitiendo múltiples fixes críticos (`BUG-INT-PWA-07` .. `16`, eliminación de `as never` en `misionesService.ts:257`, módulos `H33` y `H75`), y adicionalmente eliminó o renombró archivos presentes en `develop` (`NuevaMisionBanner.tsx`, `TerrenoMisionesPendientes.module.css`, `TerrenoSiguienteMision.tsx`, `lib/socket/client.ts`).
- **Pasos para reproducir:**
  1. Ejecutar `rg -n "DEV_PATRULLA_TOKEN|DEV_PATRULLA_USER_ID" src/` y `rg -n "as never" src/services/`.
  2. Ejecutar `git merge-tree --write-tree HEAD origin/develop` y observar los conflictos en más de `30` archivos compartidos.
- **Comportamiento esperado:**
  Integrar `origin/develop` en `feature/h44-solicitar-apoyo-adicional-terreno` resolviendo conflictos sin revertir módulos ni correcciones previas (`HU-33`, `HU-75`, `H42`, `H68`, `BUG-INT-PWA-*`), eliminar completamente `DEV_PATRULLA_TOKEN` / `DEV_PATRULLA_USER_ID` y retirar la aserción `as never` de `misionesService.ts:257`.

---

### `BUG-H44-PWA-01` — Pérdida silenciosa de múltiples solicitudes de apoyo offline en `encolarAccionOutbox` y reseteo prematuro de `sincronizacionPendiente`
- **Severidad:** **Alta** (Pérdida de Datos Operativos Offline-First / Integridad de Cola IndexedDB)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/services/offlineQueue.ts` (`L371–386`)
  - `src/services/solicitudApoyoService.ts` (`L219`, `L358–381`)
  - `src/services/misionesService.ts` (`L588–642`, `L715–722`, `L999`)
- **Descripción técnica:**
  1. **Sobrescritura destructiva en `outbox` para múltiples solicitudes de apoyo:** Tras enviar una solicitud, `SolicitudApoyoCuadrillaCard.tsx:129` reinicia el formulario para permitir solicitudes sucesivas en la misma faena `EN_CURSO`, generando en `solicitudApoyoService.ts:219` un `localId` único (`apoyo-local-...`). No obstante, `encolarAccionOutbox()` (`offlineQueue.ts:371`) únicamente exime de deduplicación a `SUBIR_EVIDENCIA`. Al enviar `2` o más solicitudes `SOLICITAR_APOYO` sin cobertura, comparten `tipo === 'SOLICITAR_APOYO'` y `url === '/api/misiones/{id}/apoyo'`, provocando que la segunda llamada sobrescriba en IndexedDB a la primera. Al reconectar, la primera solicitud se pierde sin llegar al backend y queda en `solicitudesApoyoLocales` con `sincronizado: false` indefinidamente.
  2. **Pérdida prematura de `sincronizacionPendiente`:** En `obtenerDetalleMision` (`misionesService.ts:715–722, 999`) y `sincronizarMisiones` (`misionesService.ts:588–642`), `mantenerOptimista` contempla únicamente estado remoto `DESPACHADA` o cierre `COMPLETADA`. Si la cuadrilla en `EN_CURSO` encola `SOLICITAR_APOYO` offline y se refresca la misión antes de drenar el `outbox`, `obtenerDetalleMision` evalúa `mantenerOptimista = false` y sobreescribe `sincronizacionPendiente` a `false`.
- **Pasos para reproducir:**
  1. Con `navigator.onLine = false` sobre una misión `EN_CURSO`, enviar `"Se solicita motoniveladora"` y luego `"Se solicita camión aljibe"` en `SolicitudApoyoCuadrillaCard`.
  2. Consultar `obtenerAccionesOutbox()` en IndexedDB (`count === 1`, sobrescrita) e inspeccionar `solicitudesApoyoLocales` tras ejecutar `sincronizar()`.
  3. Estando una solicitud `SOLICITAR_APOYO` en `outbox`, invocar `obtenerDetalleMision(id)` y observar `sincronizacionPendiente === false`.
- **Comportamiento esperado:**
  Eximir `SOLICITAR_APOYO` de la deduplicación por `(tipo, url)` en `encolarAccionOutbox` (conservando además orden FIFO monotónico en `outbox` y evitando re-encolar duplicados exactos por `_localId`), y preservar `sincronizacionPendiente: true` en `obtenerDetalleMision` / `sincronizarMisiones` mientras existan acciones `SOLICITAR_APOYO` pendientes en `outbox` o ítems con `sincronizado === false`.

---

### `BUG-H44-PWA-02` — Reversión incompleta ante rechazo diferido `403`/`409`, ausencia de expiración `401` en `useConnectivity` y clasificación errónea de `408`/`429`
- **Severidad:** **Alta** (Consistencia Offline-First / Manejo de Errores HTTP y Sesión JWT)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts` (`L65–67`, `L187–197`, `L480–572`)
  - `src/services/solicitudApoyoService.ts` (`L248–255`, `L342–347`)
- **Descripción técnica:**
  1. **Reversión parcial de estado optimista en `useConnectivity.ts:539–570`:** Al encolar offline, `solicitudApoyoService.ts:250-252` graba `requiereApoyoAdicional: true`, `requiereCuadrillaAdicional` y `ultimoDetalleApoyoRequerido` en `datosAdicionales`. Cuando el servidor rechaza la petición diferida con error terminal (`400/403/404/409/422`), `useConnectivity` filtra `solicitudesApoyoLocales`, pero omite recalcular o limpiar dichas banderas si `listaFiltrada` queda sin elementos y tampoco emite evento de alerta (`sgrai:sync-error`) hacia la interfaz.
  2. **Reintentos infinitos ante `401 Unauthorized` en `useConnectivity.ts:187–197`:** La cola `outbox` no incluye `401` entre errores procesados ni invoca `handleUnauthorizedSession()` cuando el token JWT expiró mientras el usuario estuvo sin red, dejando el temporizador cada 15s (`L713`) reintentando la petición fallida sin redirigir a login. Tampoco inyecta `x-user-id` derivado del JWT en `L65–67`.
  3. **Clasificación indebida de `408` y `429` en `solicitudApoyoService.ts:342`:** La condición `if (status >= 400 && status < 500)` aborta con error terminal respuestas transitorias `408 Request Timeout` y `429 Too Many Requests` en lugar de permitir su encolamiento Offline-First.
- **Comportamiento esperado:**
  Recalcular consistentemente `requiereApoyoAdicional`, `requiereCuadrillaAdicional` y `ultimoDetalleApoyoRequerido` al revertir `SOLICITAR_APOYO`, propagar alerta visual de sincronización rechazada, cortar el bucle de reintentos con `handleUnauthorizedSession()` ante `401`, inyectar `x-user-id` desde el JWT igual que `apiClient`, y excluir `408`/`429` de los errores no recuperables en `solicitudApoyoService.ts`.

---

### `BUG-H44-PWA-04` — Manejador incompleto de `ACK_NOTIFICACION`, feedback residual en tarjeta, `3` warnings ESLint y brechas de pruebas/métricas
- **Severidad:** **Media** (Calidad Estática / Cobertura de Pruebas / Offline-First / Documentación)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts`, `src/components/misiones/SolicitudApoyoCuadrillaCard.tsx` (`L77–79`), `src/components/misiones/EvaluacionReporteCierreCard.tsx` (`L12, 237, 244`)
  - `src/hooks/__tests__/useConnectivity.test.ts` (`L378–490`), `src/services/__tests__/solicitudApoyoService.test.ts`, `src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx`
  - `docs/qa/matrices/matriz-pruebas-terreno.md` (`L37–39`), `docs/design/components.md` (`L95`)
- **Descripción técnica:**
  1. **`ACK_NOTIFICACION` sin post-procesamiento en `useConnectivity`:** Las acciones `ACK_NOTIFICACION` encoladas por `notificacionesService.ts:190, 238` no actualizan el almacén local `notificaciones` en IndexedDB al sincronizar ni disponen de prueba en `useConnectivity.test.ts`.
  2. **Feedback residual al desmarcar en `SolicitudApoyoCuadrillaCard.tsx:77–79`:** `handleToggleApoyo` limpia `feedback` únicamente cuando `checked === true`, manteniendo visible un aviso de éxito/error anterior tras desmarcar la casilla.
  3. **`3` advertencias ESLint vigentes:** `EvaluacionReporteCierreCard.tsx` conserva `Info` (`L12`), `contadorResumenClase` (`L237`) y `contadorMotivoClase` (`L244`) sin usar.
  4. **Cobertura faltante para HU-44 y métricas desactualizadas en `docs/`:**
     - `useConnectivity.test.ts:378–490` prueba la rama `409` sin validar la remoción del ítem `apoyo-local-2` ni la reconciliación/reversión en `guardarMisionLocal` / `obtenerDetalleMision`, ni contempla múltiples `SOLICITAR_APOYO` consecutivas offline.
     - `solicitudApoyoService.test.ts` no valida la degradación al outbox ante `500`/`503` ni error de red en línea.
     - `SolicitudApoyoCuadrillaCard.test.tsx` no valida el toast de guardado offline (`enColaOffline: true`) ni la visualización de error `403`/`409` conservando el texto digitado.
     - `docs/qa/matrices/matriz-pruebas-terreno.md:38–39` indica `394` pruebas frente a `405` ejecutadas en la rama, y `docs/design/components.md:95` omite la casilla `"Requiere cuadrilla adicional"`.
- **Comportamiento esperado:**
  Limpiar las `3` advertencias ESLint, restablecer `feedback` al desmarcar en `SolicitudApoyoCuadrillaCard`, cubrir en Vitest los escenarios `5xx`/red, múltiples solicitudes offline, reversión `409`, `ACK_NOTIFICACION` y error/offline en UI, y alinear las métricas de `matriz-pruebas-terreno.md` y descripción de `components.md`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H44-PWA-03` | Divergencia severa respecto a `origin/develop` con colisiones masivas de fusión, presencia de `DEV_PATRULLA_TOKEN` y aserción `as never` | Seguridad / Integración Gitflow | Sistema / Estática | Crítica | Rama `feature/h44-solicitar-apoyo-adicional-terreno` comparada contra `origin/develop` | `rg -n DEV_PATRULLA_TOKEN src/`, `rg -n "as never" src/` y `git merge-tree --write-tree HEAD origin/develop` | Ausencia total de tokens estáticos de bypass, cero aserciones `as never` en producción y fusión limpia con `origin/develop` preservando `HU-33`/`HU-75` | `DEV_PATRULLA_TOKEN` activo en `client.ts` y servicios de patrulla; `as never` en `misionesService.ts:257`; `30+` archivos en conflicto al simular merge contra `origin/develop` | ABIERTO | 06/12/2026 01:12 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H44-PWA-01` | Pérdida silenciosa de múltiples solicitudes de apoyo offline en `encolarAccionOutbox` y reseteo prematuro de `sincronizacionPendiente` | Offline-First / Persistencia | Servicios / IndexedDB | Alta | Misión `EN_CURSO` con `navigator.onLine = false` y envío de 2 solicitudes distintas (`apoyo-local-1` y `apoyo-local-2`) | 2 invocaciones consecutivas de `solicitarApoyoAdicional(misionId, ...)` offline seguidas de `obtenerAccionesOutbox()` y `obtenerDetalleMision(id)` | Ambas solicitudes permanecen en `outbox` en orden causal FIFO y `obtenerDetalleMision` preserva `sincronizacionPendiente: true` | `encolarAccionOutbox` sobrescribe la primera acción por compartir `(tipo, url)`; `obtenerDetalleMision` resetea `sincronizacionPendiente: false` en `EN_CURSO` | ABIERTO | 06/12/2026 01:13 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H44-PWA-02` | Reversión incompleta ante rechazo diferido `403`/`409`, ausencia de expiración `401` en `useConnectivity` y clasificación errónea de `408`/`429` | Offline-First / Manejo de Errores | Hooks / Servicios | Alta | Acción `SOLICITAR_APOYO` pendiente en `outbox` o rechazo HTTP `401`/`408`/`409`/`429` | Respuestas simuladas HTTP `409`, `401`, `408` y `429` durante sincronización y servicio | Limpia banderas `requiereApoyoAdicional` si no quedan solicitudes, dispara evento de error, invoca `handleUnauthorizedSession()` en `401` y encola `408`/`429` | Banderas optimistas permanecen en `datosAdicionales` sin alerta visual, `401` reintenta cada 15s indefinidamente y `408`/`429` abortan sin encolar | ABIERTO | 06/12/2026 01:14 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H44-PWA-04` | Manejador incompleto de `ACK_NOTIFICACION`, feedback residual al desmarcar en tarjeta, `3` warnings ESLint y brechas de pruebas/métricas | Calidad / Cobertura / Documental | Estática / Componentes / Docs | Media | Ejecución de `npm run lint`, inspección de `SolicitudApoyoCuadrillaCard.tsx`, suites HU-44 y `matriz-pruebas-terreno.md` | `npm run lint`, pruebas `5xx`/offline UI/`409` en `SolicitudApoyoCuadrillaCard.test.tsx`, `useConnectivity.test.ts` y `matriz-pruebas-terreno.md` | `0` warnings ESLint, feedback limpio al desmarcar, cobertura explícita de error UI/`5xx`/rollback `409`/`ACK_NOTIFICACION` y métricas reales (`75` / `405`) | `3` warnings en `EvaluacionReporteCierreCard.tsx`, banner residual al desmarcar, faltan tests de error UI/`5xx`/rollback y matriz declara `394` pruebas en lugar de `405` | ABIERTO | 06/12/2026 01:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H44-PWA-01` | Visibilidad inicial en misión `EN_CURSO` con permiso `reportes:crear`: casilla destacada `"Requiere apoyo adicional"` desmarcada y campo condicional oculto | Funcional / UI (CA-1) | Componentes | Crítica | Usuario `DELEGADO_CUADRILLA` con `unidadActiva: true`, permiso `reportes:crear` y misión `EN_CURSO` | `<SolicitudApoyoCuadrillaCard misionActual={misionEnCurso} />` en estado inicial | Casilla `"Requiere apoyo adicional"` renderizada, desmarcada (`checked === false`) y `"Detalle de apoyo requerido"` oculto | Verificado en `SolicitudApoyoCuadrillaCard.test.tsx` y `CuadrillaSolicitudApoyo.test.tsx`: casilla destacada presente y textarea oculto inicialmente | APROBADO | 06/12/2026 01:16 | N/A | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-02` | Despliegue condicional de `"Detalle de apoyo requerido"` (`detalle_apoyo_requerido`) al marcar la casilla y bloqueo con `< 5` caracteres útiles | Validación / UI (CA-2) | Unitaria / Componentes | Crítica | Casilla `"Requiere apoyo adicional"` activada; entradas inválidas `""` y `"abc"` / `"   abcd  "` | `solicitudApoyoSchema.safeParse(...)` y envío UI con `'abc'` | Despliega textarea con `aria-required="true"` y bloquea envío mostrando alerta `role="alert"` exigiendo mínimo `5` caracteres sin invocar API | `solicitudApoyo.test.ts` (`4/4`) y `SolicitudApoyoCuadrillaCard.test.tsx` (`5/5`) confirman bloqueo estricto `< 5` caracteres | APROBADO | 06/12/2026 01:16 | N/A | feat(api): agregar contrato OpenAPI, tipos y validación Zod para solicitud de apoyo adicional (HU-44) |
| `CP-H44-PWA-03` | Limpieza automática de `"Requiere cuadrilla adicional"` al desmarcar apoyo adicional y tope máximo de `1000` caracteres (`TEXTAREA_MAX`) | Validación / Regla UX | Unitaria / Componentes | Media | Casilla `"Requiere apoyo adicional"` y `"Requiere cuadrilla adicional"` marcadas; cadena de `1001` caracteres | Secuencia click marcar apoyo -> marcar cuadrilla -> desmarcar apoyo -> volver a marcar apoyo; `'a'.repeat(1001)` | `requiereCuadrillaAdicional` vuelve a `false` al desmarcar apoyo adicional; Zod rechaza `> 1000` caracteres | Verificado en `SolicitudApoyoCuadrillaCard.test.tsx` y `solicitudApoyo.test.ts` | APROBADO | 06/12/2026 01:16 | N/A | feat(terreno): agregar casilla requiere cuadrilla adicional en solicitud de apoyo (HU-44) |
| `CP-H44-PWA-04` | Envío online exitoso a `POST /api/misiones/{id}/apoyo` (`201 Created`) con confirmación, actualización de badge y permanencia en estado `EN_CURSO` | Funcional / Integración (CA-3, CA-4, CA-5) | Servicios / Componentes | Crítica | `navigator.onLine = true`, misión `EN_CURSO`, detalle `"Se solicita motoniveladora y cuadrilla adicional de despeje"` y `requiereCuadrillaAdicional: true` | `apiClient.POST('/api/misiones/{id}/apoyo', { params: { path: { id } }, body: { ... } })` con respuesta `201 Created` | Envía `POST` con payload camelCase validado, persiste en IndexedDB con `sincronizado: true`, muestra `"Apoyo solicitado (1)"` y `"Cuadrilla adicional solicitada"`, y mantiene misión `EN_CURSO` | Verificado en `solicitudApoyoService.test.ts`, `SolicitudApoyoCuadrillaCard.test.tsx` y `CuadrillaSolicitudApoyo.test.tsx` | APROBADO | 06/12/2026 01:16 | N/A | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-05` | Consolidación de historial remoto/local (`camelCase` y `snake_case`) sin duplicados y exclusión de reportes `VERIFICACION_CIERRE` / `EVALUACION_PRIORIDAD` | Regla de Negocio / ICS | Unitaria / Servicios | Alta | Misión con `reportesTerreno` heterogéneos (`VERIFICACION_CIERRE`, `EVALUACION_PRIORIDAD`, `SOLICITUD_APOYO`) y `solicitudesApoyoLocales` | `obtenerSolicitudesApoyoMision(mision)` con registros duplicados por `id` y reportes de patrulla con `requiereApoyoAdicional: true` | Filtra reportes de verificación/prioridad, ordena cronológicamente descendente y evita duplicar ítems sincronizados | Verificado en `solicitudApoyoService.test.ts` (`6/6` pruebas aprobadas) | APROBADO | 06/12/2026 01:16 | N/A | fix(terreno): filtrar reportes de verificación al normalizar solicitudes de apoyo (HU-44) |
| `CP-H44-PWA-06` | Restricción RBAC (`reportes:crear`) y estado de misión (`DESPACHADA` oculto vs `COMPLETADA` historial solo lectura) | Seguridad / RBAC (CA-6) | Componentes | Crítica | Usuario sin `reportes:crear`, misión en `DESPACHADA` y misión `COMPLETADA` con historial | `CuadrillaMisionDetailPage` renderizada en `DESPACHADA`, `EN_CURSO` sin `reportes:crear` y `COMPLETADA` con historial | Oculta `"Solicitar Apoyo Adicional"` en `DESPACHADA` y sin `reportes:crear`; en `COMPLETADA` muestra historial sin formulario editable | Verificado en `CuadrillaSolicitudApoyo.test.tsx` (`3/3` pruebas aprobadas) | APROBADO | 06/12/2026 01:16 | N/A | test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44) |
| `CP-H44-PWA-07` | Manejo de errores terminales en servicio (`400`, `403`, `409`) y expiración `401` sin encolar mutación en `outbox` | Seguridad / Negativa (CA-6) | Servicios | Alta | `navigator.onLine = true` y respuestas API `400`, `401`, `403`, `409` | `solicitarApoyoAdicional(...)` frente a status `400`, `401`, `403` y `409` | Lanza `SolicitarApoyoServiceError`, invoca `handleUnauthorizedSession()` en `401` y nunca invoca `encolarAccionOutbox` | Verificado en `solicitudApoyoService.test.ts` | APROBADO | 06/12/2026 01:16 | N/A | test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44) |
| `CP-H44-PWA-08` | Persistencia unitaria offline y sincronización unitaria simple (`SOLICITAR_APOYO` único) limpiando `_localId` al reconectar (`201`) | Offline-First / Sincronización | Servicios / Hooks | Crítica | Una única solicitud offline pendiente en `outbox` con `_localId: 'apoyo-local-1'` | `solicitarApoyoAdicional` offline (`navigator.onLine = false`) y `useConnectivity.sincronizar()` ante `201 Created` | Encola `SOLICITAR_APOYO` (`sincronizado: false`); al reconectar excluye `_localId` del body HTTP y marca `sincronizado: true` | Verificado en `solicitudApoyoService.test.ts` y `useConnectivity.test.ts` | APROBADO | 06/12/2026 01:16 | N/A | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-09` | Protección perimetral en `src/proxy.ts` e infraestructura PWA (`sw.js`, `manifest.webmanifest`) en servidor productivo compilado | Seguridad / Infraestructura PWA | Sistema / HTTP | Alta | Servidor compilado ejecutándose con `npx next start -p 3003` | `GET /terreno/cuadrilla/misiones/70000000-...-0044` (sin y con cookie), `GET /terreno/sw.js` y `GET /terreno/manifest.webmanifest` | `307` hacia `/terreno/login?returnUrl=...` sin cookie; `200 OK` con cookie; `Service-Worker-Allowed: /terreno` y manifest válido `es-CL` | Verificado en vivo con `curl` sobre `localhost:3003`: todas las respuestas y cabeceras coinciden | APROBADO | 06/12/2026 01:17 | N/A | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-10` | Compilación TypeScript (`tsc`), empaquetado (`npm run build`), diseño plano (`0px`), iconografía `lucide-react` (`0` emojis) y fuente Noto Sans local | UI / Compilación / Estándar | Estática / Sistema | Alta | Rama `feature/h44-solicitar-apoyo-adicional-terreno` con dependencias instaladas | `npx tsc --noEmit`, `npm run build`, grep `next/font/google`, escaneo de emojis y `SolicitudApoyoCuadrillaCard.module.css` | Exit `0` en `tsc` y `next build` (`8/8` estáticas, `9` rutas), `0` emojis, `0` `next/font/google`, esquinas `0px` y targets `>= 48px` | Verificado en ejecución (`tsc` `exit 0`, `next build` `exit 0`, `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`) | APROBADO | 06/12/2026 01:12 | N/A | feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44) |
| `CP-H44-PWA-11` | Contrato OpenAPI `POST /api/misiones/{id}/apoyo` y manual de usuario H44 con secciones offline y permisos del dispositivo (`AGENTS.md §5`) | Contrato OpenAPI / Documental | Documentación | Media | Archivos `src/types/api-generated.d.ts`, `docs/api/contratos-terreno.md` y `docs/manuals/H44-solicitar-apoyo-adicional-cuadrilla.md` | Revisión frente a `AGENTS.md §5`, esquemas `SolicitarApoyoMisionInput`/`Response` y `contratos-terreno.md §2.6` | Contratos generados coinciden con payload/respuestas y manual incluye pasos UI, comportamiento sin conexión y permisos | Manual (`51` líneas) y contratos OpenAPI verificados alineados con implementación | APROBADO | 06/12/2026 01:13 | N/A | docs(cuadrilla): agregar manual de usuario H44 y actualizar contratos, componentes y matriz QA |

---

## 4. Bloque TSV Consolidado (Exportable a Hoja de Cálculo)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H44-PWA-03	Divergencia severa respecto a origin/develop con colisiones masivas de fusión, presencia de DEV_PATRULLA_TOKEN y aserción as never	Seguridad / Integración Gitflow	Sistema / Estática	Crítica	Rama feature/h44-solicitar-apoyo-adicional-terreno comparada contra origin/develop	rg -n "DEV_PATRULLA_TOKEN|DEV_PATRULLA_USER_ID" src/, rg -n "as never" src/ y git merge-tree --write-tree HEAD origin/develop	Ausencia total de tokens estáticos de bypass, cero aserciones as never en producción y fusión limpia con origin/develop preservando HU-33/HU-75	DEV_PATRULLA_TOKEN activo en client.ts y servicios de patrulla; as never en misionesService.ts:257; 30+ archivos en conflicto al simular merge contra origin/develop	ABIERTO	06/12/2026 01:12	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H44-PWA-01	Pérdida silenciosa de múltiples solicitudes de apoyo offline en encolarAccionOutbox y reseteo prematuro de sincronizacionPendiente	Offline-First / Persistencia	Servicios / IndexedDB	Alta	Misión EN_CURSO con navigator.onLine = false y envío de 2 solicitudes distintas (apoyo-local-1 y apoyo-local-2)	2 invocaciones consecutivas de solicitarApoyoAdicional(misionId, ...) offline seguidas de obtenerAccionesOutbox() y obtenerDetalleMision(id)	Ambas solicitudes permanecen en outbox en orden causal FIFO y obtenerDetalleMision preserva sincronizacionPendiente: true	encolarAccionOutbox sobrescribe la primera acción por compartir (tipo, url); obtenerDetalleMision resetea sincronizacionPendiente: false en EN_CURSO	ABIERTO	06/12/2026 01:13	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H44-PWA-02	Reversión incompleta ante rechazo diferido 403/409, ausencia de expiración 401 en useConnectivity y clasificación errónea de 408/429	Offline-First / Manejo de Errores	Hooks / Servicios	Alta	Acción SOLICITAR_APOYO pendiente en outbox o rechazo HTTP 401/408/409/429	Respuestas simuladas HTTP 409, 401, 408 y 429 durante sincronización y servicio	Limpia banderas requiereApoyoAdicional si no quedan solicitudes, dispara evento de error, invoca handleUnauthorizedSession() en 401 y encola 408/429	Banderas optimistas permanecen en datosAdicionales sin alerta visual, 401 reintenta cada 15s indefinidamente y 408/429 abortan sin encolar	ABIERTO	06/12/2026 01:14	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H44-PWA-04	Manejador incompleto de ACK_NOTIFICACION, feedback residual al desmarcar en tarjeta, 3 warnings ESLint y brechas de pruebas/métricas	Calidad / Cobertura / Documental	Estática / Componentes / Docs	Media	Ejecución de npm run lint, inspección de SolicitudApoyoCuadrillaCard.tsx, suites HU-44 y matriz-pruebas-terreno.md	npm run lint, pruebas 5xx/offline UI/409 en SolicitudApoyoCuadrillaCard.test.tsx, useConnectivity.test.ts y matriz-pruebas-terreno.md	0 warnings ESLint, feedback limpio al desmarcar, cobertura explícita de error UI/5xx/rollback 409/ACK_NOTIFICACION y métricas reales (75 / 405)	3 warnings en EvaluacionReporteCierreCard.tsx, banner residual al desmarcar, faltan tests de error UI/5xx/rollback y matriz declara 394 pruebas en lugar de 405	ABIERTO	06/12/2026 01:15	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H44-PWA-01	Visibilidad inicial en misión EN_CURSO con permiso reportes:crear: casilla destacada "Requiere apoyo adicional" desmarcada y campo condicional oculto	Funcional / UI (CA-1)	Componentes	Crítica	Usuario DELEGADO_CUADRILLA con unidadActiva: true, permiso reportes:crear y misión EN_CURSO	<SolicitudApoyoCuadrillaCard misionActual={misionEnCurso} /> en estado inicial	Casilla "Requiere apoyo adicional" renderizada, desmarcada (checked === false) y "Detalle de apoyo requerido" oculto	Verificado en SolicitudApoyoCuadrillaCard.test.tsx y CuadrillaSolicitudApoyo.test.tsx: casilla destacada presente y textarea oculto inicialmente	APROBADO	06/12/2026 01:16	N/A	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-02	Despliegue condicional de "Detalle de apoyo requerido" (detalle_apoyo_requerido) al marcar la casilla y bloqueo con < 5 caracteres útiles	Validación / UI (CA-2)	Unitaria / Componentes	Crítica	Casilla "Requiere apoyo adicional" activada; entradas inválidas "" y "abc" / "   abcd  "	solicitudApoyoSchema.safeParse(...) y envío UI con 'abc'	Despliega textarea con aria-required="true" y bloquea envío mostrando alerta role="alert" exigiendo mínimo 5 caracteres sin invocar API	solicitudApoyo.test.ts (4/4) y SolicitudApoyoCuadrillaCard.test.tsx (5/5) confirman bloqueo estricto < 5 caracteres	APROBADO	06/12/2026 01:16	N/A	feat(api): agregar contrato OpenAPI, tipos y validación Zod para solicitud de apoyo adicional (HU-44)
CP-H44-PWA-03	Limpieza automática de "Requiere cuadrilla adicional" al desmarcar apoyo adicional y tope máximo de 1000 caracteres (TEXTAREA_MAX)	Validación / Regla UX	Unitaria / Componentes	Media	Casilla "Requiere apoyo adicional" y "Requiere cuadrilla adicional" marcadas; cadena de 1001 caracteres	Secuencia click marcar apoyo -> marcar cuadrilla -> desmarcar apoyo -> volver a marcar apoyo; 'a'.repeat(1001)	requiereCuadrillaAdicional vuelve a false al desmarcar apoyo adicional; Zod rechaza > 1000 caracteres	Verificado en SolicitudApoyoCuadrillaCard.test.tsx y solicitudApoyo.test.ts	APROBADO	06/12/2026 01:16	N/A	feat(terreno): agregar casilla requiere cuadrilla adicional en solicitud de apoyo (HU-44)
CP-H44-PWA-04	Envío online exitoso a POST /api/misiones/{id}/apoyo (201 Created) con confirmación, actualización de badge y permanencia en estado EN_CURSO	Funcional / Integración (CA-3, CA-4, CA-5)	Servicios / Componentes	Crítica	navigator.onLine = true, misión EN_CURSO, detalle "Se solicita motoniveladora y cuadrilla adicional de despeje" y requiereCuadrillaAdicional: true	apiClient.POST('/api/misiones/{id}/apoyo', { params: { path: { id } }, body: { ... } }) con respuesta 201 Created	Envía POST con payload camelCase validado, persiste en IndexedDB con sincronizado: true, muestra "Apoyo solicitado (1)" y "Cuadrilla adicional solicitada", y mantiene misión EN_CURSO	Verificado en solicitudApoyoService.test.ts, SolicitudApoyoCuadrillaCard.test.tsx y CuadrillaSolicitudApoyo.test.tsx	APROBADO	06/12/2026 01:16	N/A	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-05	Consolidación de historial remoto/local (camelCase y snake_case) sin duplicados y exclusión de reportes VERIFICACION_CIERRE / EVALUACION_PRIORIDAD	Regla de Negocio / ICS	Unitaria / Servicios	Alta	Misión con reportesTerreno heterogéneos (VERIFICACION_CIERRE, EVALUACION_PRIORIDAD, SOLICITUD_APOYO) y solicitudesApoyoLocales	obtenerSolicitudesApoyoMision(mision) con registros duplicados por id y reportes de patrulla con requiereApoyoAdicional: true	Filtra reportes de verificación/prioridad, ordena cronológicamente descendente y evita duplicar ítems sincronizados	Verificado en solicitudApoyoService.test.ts (6/6 pruebas aprobadas)	APROBADO	06/12/2026 01:16	N/A	fix(terreno): filtrar reportes de verificación al normalizar solicitudes de apoyo (HU-44)
CP-H44-PWA-06	Restricción RBAC (reportes:crear) y estado de misión (DESPACHADA oculto vs COMPLETADA historial solo lectura)	Seguridad / RBAC (CA-6)	Componentes	Crítica	Usuario sin reportes:crear, misión en DESPACHADA y misión COMPLETADA con historial	CuadrillaMisionDetailPage renderizada en DESPACHADA, EN_CURSO sin reportes:crear y COMPLETADA con historial	Oculta "Solicitar Apoyo Adicional" en DESPACHADA y sin reportes:crear; en COMPLETADA muestra historial sin formulario editable	Verificado en CuadrillaSolicitudApoyo.test.tsx (3/3 pruebas aprobadas)	APROBADO	06/12/2026 01:16	N/A	test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44)
CP-H44-PWA-07	Manejo de errores terminales en servicio (400, 403, 409) y expiración 401 sin encolar mutación en outbox	Seguridad / Negativa (CA-6)	Servicios	Alta	navigator.onLine = true y respuestas API 400, 401, 403, 409	solicitarApoyoAdicional(...) frente a status 400, 401, 403 y 409	Lanza SolicitarApoyoServiceError, invoca handleUnauthorizedSession() en 401 y nunca invoca encolarAccionOutbox	Verificado en solicitudApoyoService.test.ts	APROBADO	06/12/2026 01:16	N/A	test(cuadrilla): agregar pruebas unitarias e integración para solicitud de apoyo adicional (HU-44)
CP-H44-PWA-08	Persistencia unitaria offline y sincronización unitaria simple (SOLICITAR_APOYO único) limpiando _localId al reconectar (201)	Offline-First / Sincronización	Servicios / Hooks	Crítica	Una única solicitud offline pendiente en outbox con _localId: 'apoyo-local-1'	solicitarApoyoAdicional offline (navigator.onLine = false) y useConnectivity.sincronizar() ante 201 Created	Encola SOLICITAR_APOYO (sincronizado: false); al reconectar excluye _localId del body HTTP y marca sincronizado: true	Verificado en solicitudApoyoService.test.ts y useConnectivity.test.ts	APROBADO	06/12/2026 01:16	N/A	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-09	Protección perimetral en src/proxy.ts e infraestructura PWA (sw.js, manifest.webmanifest) en servidor productivo compilado	Seguridad / Infraestructura PWA	Sistema / HTTP	Alta	Servidor compilado ejecutándose con npx next start -p 3003	GET /terreno/cuadrilla/misiones/70000000-...-0044 (sin y con cookie), GET /terreno/sw.js y GET /terreno/manifest.webmanifest	307 hacia /terreno/login?returnUrl=... sin cookie; 200 OK con cookie; Service-Worker-Allowed: /terreno y manifest válido es-CL	Verificado en vivo con curl sobre localhost:3003: todas las respuestas y cabeceras coinciden	APROBADO	06/12/2026 01:17	N/A	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-10	Compilación TypeScript (tsc), empaquetado (npm run build), diseño plano (0px), iconografía lucide-react (0 emojis) y fuente Noto Sans local	UI / Compilación / Estándar	Estática / Sistema	Alta	Rama feature/h44-solicitar-apoyo-adicional-terreno con dependencias instaladas	npx tsc --noEmit, npm run build, grep next/font/google, escaneo de emojis y SolicitudApoyoCuadrillaCard.module.css	Exit 0 en tsc y next build (8/8 estáticas, 9 rutas), 0 emojis, 0 next/font/google, esquinas 0px y targets >= 48px	Verificado en ejecución (tsc exit 0, next build exit 0, EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts)	APROBADO	06/12/2026 01:12	N/A	feat(cuadrilla): implementar servicio, cola offline y componente SolicitudApoyoCuadrillaCard (HU-44)
CP-H44-PWA-11	Contrato OpenAPI POST /api/misiones/{id}/apoyo y manual de usuario H44 con secciones offline y permisos del dispositivo (AGENTS.md §5)	Contrato OpenAPI / Documental	Documentación	Media	Archivos src/types/api-generated.d.ts, docs/api/contratos-terreno.md y docs/manuals/H44-solicitar-apoyo-adicional-cuadrilla.md	Revisión frente a AGENTS.md §5, esquemas SolicitarApoyoMisionInput/Response y contratos-terreno.md §2.6	Contratos generados coinciden con payload/respuestas y manual incluye pasos UI, comportamiento sin conexión y permisos	Manual (51 líneas) y contratos OpenAPI verificados alineados con implementación	APROBADO	06/12/2026 01:13	N/A	docs(cuadrilla): agregar manual de usuario H44 y actualizar contratos, componentes y matriz QA
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable

### 5.1 Suite completa y subconjunto dirigido de HU-44 (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada (`06/12/2026 01:11`):

```text
 Test Files  75 passed (75)
      Tests  405 passed (405)
   Start at  01:11:40
   Duration  17.29s (transform 7.42s, setup 21.05s, collect 37.12s, tests 32.06s, environment 100.21s, prepare 11.86s)
```

Ejecutar los `6` archivos directamente vinculados con HU-44 y su cola offline:

```bash
npx vitest run \
  src/lib/validations/__tests__/solicitudApoyo.test.ts \
  src/services/__tests__/solicitudApoyoService.test.ts \
  src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaSolicitudApoyo.test.tsx" \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/services/__tests__/offlineQueue.test.ts
```

Salida observada (`06/12/2026 01:16`):

```text
 ✓ src/services/__tests__/offlineQueue.test.ts (7 tests) 36ms
 ✓ src/lib/validations/__tests__/solicitudApoyo.test.ts (4 tests) 16ms
 ✓ src/services/__tests__/solicitudApoyoService.test.ts (6 tests) 27ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (10 tests) 171ms
 ✓ src/components/misiones/__tests__/SolicitudApoyoCuadrillaCard.test.tsx (5 tests) 614ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaSolicitudApoyo.test.tsx (3 tests) 843ms

 Test Files  6 passed (6)
      Tests  35 passed (35)
   Start at  01:16:10
   Duration  3.83s (transform 1.46s, setup 1.26s, collect 3.27s, tests 1.71s, environment 5.87s, prepare 775ms)
```

### 5.2 Ejecución filtrada por nombre de bloque (`npm test -- -t "..."`)

```bash
npm test -- -t "solicitudApoyo"
npm test -- -t "SolicitudApoyoCuadrillaCard"
npm test -- -t "Solicitud de Apoyo Adicional"
npm test -- -t "SOLICITAR_APOYO"
```

Salidas observadas (`06/12/2026 01:16 - 01:17`):

- `-t "solicitudApoyo"`: `2 passed | 73 skipped (75)` test files, `10 passed | 395 skipped (405)` tests (`12.09s`).
- `-t "SolicitudApoyoCuadrillaCard"`: `1 passed | 74 skipped (75)` test files, `5 passed | 400 skipped (405)` tests (`11.29s`).
- `-t "Solicitud de Apoyo Adicional"`: `1 passed | 74 skipped (75)` test files, `3 passed | 402 skipped (405)` tests (`11.57s`).
- `-t "SOLICITAR_APOYO"`: `2 passed | 73 skipped (75)` test files, `2 passed | 403 skipped (405)` tests (`11.31s`).

### 5.3 Verificación de tipos TypeScript, ESLint y Build de producción

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Salidas observadas (`06/12/2026 01:12`):

- `npx tsc --noEmit`: exit code `0` (`0` errores).
- `npm run lint`: exit code `0` con **`3` advertencias** (`BUG-H44-PWA-04`):

```text
/home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/components/misiones/EvaluacionReporteCierreCard.tsx
   12:3  warning  'Info' is defined but never used                           @typescript-eslint/no-unused-vars
  237:9  warning  'contadorResumenClase' is assigned a value but never used  @typescript-eslint/no-unused-vars
  244:9  warning  'contadorMotivoClase' is assigned a value but never used   @typescript-eslint/no-unused-vars

✖ 3 problems (0 errors, 3 warnings)
```

- `npm run build` (Next.js `16.3.4` Webpack): exit code `0`, `✓ Compiled successfully in 5.7s`, `✓ Finished TypeScript in 5.0s`, `✓ Generating static pages using 11 workers (8/8) in 675ms` (`9` rutas generadas).

### 5.4 Verificaciones estáticas y divergencia con `origin/develop`

```bash
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "^(<<<<<<<|=======|>>>>>>>)" src docs public || echo "OK: sin marcadores conflicto"
rg -n "as never" src/services/misionesService.ts
rg -n "DEV_PATRULLA_TOKEN|DEV_PATRULLA_USER_ID" src/
git merge-tree --write-tree HEAD origin/develop
```

Salidas observadas (`06/12/2026 01:11 - 01:12`):

- `OK: sin Google Fonts`
- `OK: sin marcadores conflicto`
- Escaneo regex de emojis Unicode en `src/`: `EMOJI_CHECK_DONE hits=0`.
- `src/services/misionesService.ts:257: } as never,` (`BUG-H44-PWA-03`).
- `DEV_PATRULLA_TOKEN` y `DEV_PATRULLA_USER_ID` activos en `src/lib/api/client.ts:5-6`, `src/services/tipologiaService.ts`, `src/services/reporteVerificacionService.ts` y `src/services/prioridadService.ts` (`BUG-H44-PWA-03`).
- `git merge-tree --write-tree HEAD origin/develop` reporta conflictos de fusión (`CONFLICTO (contenido)` / `CONFLICTO (agregar/agregar)`) en más de `30` archivos respecto a `origin/develop`.

### 5.5 Verificación HTTP en vivo contra `sgrai-pwa` (`http://localhost:3003`) y contratos `sgrai-api`

Iniciar el servidor compilado en puerto temporal `3003`:

```bash
npx next start -p 3003
```

1. **Acceso sin cookie de sesión a detalle de misión de cuadrilla (esperado `307 Temporary Redirect`):**

```bash
curl -i -s "http://localhost:3003/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000044"
```

Respuesta HTTP real observada (`06/12/2026 01:17`):

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000044
Date: Sun, 06 Dec 2026 04:17:04 GMT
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

Respuesta HTTP real observada (`06/12/2026 01:17`):

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Sun, 06 Dec 2026 04:17:04 GMT
```

3. **Verificación de Service Worker y Web App Manifest:**

```bash
curl -i -s "http://localhost:3003/terreno/sw.js"
curl -i -s "http://localhost:3003/terreno/manifest.webmanifest"
```

Respuestas HTTP reales observadas (`06/12/2026 01:17`):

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

*(Durante la ejecución de esta auditoría sobre el cliente `sgrai-pwa`, el servicio `sgrai-api` en `localhost:4001` no se encontraba en ejecución — `API_4001_UNREACHABLE` —, por lo que estos comandos replican el contrato `POST /api/misiones/{id}/apoyo` validado contra `src/types/api-generated.d.ts` para pruebas integradas de sistema).*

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
| **CA-1:** En el formulario de reporte de terreno de la PWA debe existir una casilla destacada `'Requiere apoyo adicional'` | `sgrai-pwa` (`SolicitudApoyoCuadrillaCard`, `CuadrillaMisionDetailPage`) | Casilla táctil `>= 56px` implementada en bloque `"Solicitar Apoyo Adicional"` durante `EN_CURSO` (`CP-H44-PWA-01`); observado mensaje residual al desmarcar (`BUG-H44-PWA-04`) | **Observado** | `CP-H44-PWA-01`, `BUG-H44-PWA-04` |
| **CA-2:** Al marcar la casilla, desplegar obligatoriamente `'Detalle de apoyo requerido'` (`detalle_apoyo_requerido`, mínimo `5` caracteres) | `sgrai-pwa` (`solicitudApoyoSchema`, `SolicitudApoyoCuadrillaCard`) | Panel condicional animado con `textarea[name="detalle_apoyo_requerido"]`, validación Zod `>= 5` y `<= 1000` caracteres (`CP-H44-PWA-02`, `CP-H44-PWA-03`) | **Aprobado (PWA)** | `CP-H44-PWA-02`, `CP-H44-PWA-03` |
| **CA-3:** Al guardar el reporte, persistir en `reporte_terreno` los campos `requiere_apoyo_adicional = true` y `detalle_apoyo_requerido` | `sgrai-api` (migración `027` y endpoint `POST /api/misiones/{id}/apoyo`) + `sgrai-pwa` (`solicitudApoyoService`, `offlineQueue`, `useConnectivity`) | Envío online (`201`) verificado en `CP-H44-PWA-04`; persistencia offline afectada por sobrescritura de múltiples envíos en `outbox`, reseteo de `sincronizacionPendiente` y rollback parcial (`BUG-H44-PWA-01`, `BUG-H44-PWA-02`) | **Observado** | `CP-H44-PWA-04`, `CP-H44-PWA-08`, `BUG-H44-PWA-01`, `BUG-H44-PWA-02` |
| **CA-4:** Emitir alerta visual prioritaria en tiempo real hacia la sala `encargado` del Centro de Mando | `sgrai-api` (`mision:apoyo_solicitado`) + `sgrai-web` + `sgrai-pwa` (`useTerrenoSocket`, `socketClient`) | Emisión hacia sala `encargado` corresponde a `sgrai-api`; `sgrai-pwa` confirma envío al operador y unifica listeners de misión; falta cubrir `ACK_NOTIFICACION` y alinear conflictos socket con `develop` | **Observado (PWA)** | `CP-H44-PWA-04`, `BUG-H44-PWA-03`, `BUG-H44-PWA-04` |
| **CA-5:** Mostrar badge destacado `'Apoyo Solicitado'` en tarjeta Kanban del incidente | `sgrai-web` (tablero Kanban) + `sgrai-api` + `sgrai-pwa` (indicadores locales equivalentes) | Renderizado Kanban corresponde a `sgrai-web`; en `sgrai-pwa` se muestran los chips `"Apoyo Solicitado"` y `"Cuadrilla adicional solicitada"` manteniendo la misión `EN_CURSO` | **Aprobado (PWA)** | `CP-H44-PWA-04`, `CP-H44-PWA-05` |
| **CA-6:** El endpoint debe requerir el permiso RBAC `reportes:crear` | `sgrai-api` (guard RBAC) + `sgrai-pwa` (`CuadrillaMisionDetailPage`, `solicitudApoyoService`) | UI restringida por `tienePermiso('reportes:crear')` (`CP-H44-PWA-06`), rechazo `403` sin encolar (`CP-H44-PWA-07`), protección de rutas `proxy.ts` (`CP-H44-PWA-09`); bloqueado por presencia de `DEV_PATRULLA_TOKEN` en el cliente (`BUG-H44-PWA-03`) | **Observado** | `CP-H44-PWA-06`, `CP-H44-PWA-07`, `CP-H44-PWA-09`, `BUG-H44-PWA-03` |
| **Calidad, Integración Gitflow, Linter y Documentación (`AGENTS.md`)** | `sgrai-pwa` | `tsc`, `next build`, diseño plano `0px`, Noto Sans local, `0` emojis y manual H44 aprobados; pendiente resolver divergencia/conflictos vs `develop`, `3` warnings ESLint y métricas en `matriz-pruebas-terreno.md` | **Observado** | `CP-H44-PWA-10`, `CP-H44-PWA-11`, `BUG-H44-PWA-03`, `BUG-H44-PWA-04` |
