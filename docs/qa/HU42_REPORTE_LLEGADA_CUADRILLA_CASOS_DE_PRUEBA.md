# Auditoría Técnica y Matriz de Casos de Prueba — HU-[42]: Reporte de Llegada a Terreno por Delegado de Cuadrilla (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H42-reporte-llegada-cuadrilla`  
**Historia de Usuario:** HU-[42] — Reporte de llegada a terreno del equipo capturando hora y coordenadas geográficas actuales  
**Desarrollador Asignado:** `MayraCarrillo`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `02/12/2026 20:45 -03:00`  
**Fecha y Hora de Primer Ciclo Re-Test:** `05/12/2026 20:41 -03:00`  
**Fecha y Hora de Segundo Ciclo Re-Test:** `07/12/2026 13:09 -03:00`  
**Fecha y Hora de Ciclo Re-Test Final:** `08/12/2026 01:21 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, ESLint 9, IndexedDB `idb` 8.0.2, `openapi-fetch` 0.17.0  
**Dictamen de Auditoría:** **APROBADO EN RE-TEST FINAL PARA INTEGRACIÓN EN `develop` (`9` defectos subsanados y verificados en `CORREGIDO`; `16` casos funcionales base `APROBADO` de `25` casos totales; `0` defectos abiertos)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades establecida en la arquitectura del sistema SGRAI (`AGENTS.md §1`), la persistencia transaccional en PostgreSQL/PostGIS (inserción del hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, transición de estado y actualización de `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion`), la validación RBAC de servidor (`misiones:terreno:ejecutar` y verificación de delegado asignado) y la emisión WebSocket del evento `mision:hito_registrado` hacia la línea de tiempo vertical del Encargado (`sgrai-web`, H23) residen en el backend `sgrai-api`.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), el alcance verificado en la rama `feature/H42-reporte-llegada-cuadrilla` comprende:

- Visibilidad y control de acceso RBAC del botón **"Llegada a Terreno"** dentro de la tarjeta **"Confirmación de arribo"** en `/cuadrilla/misiones/[id]`, habilitado tras aceptar la asignación (H40, estado `EN_CURSO`), junto con la transición visual al panel **"En Trabajos de Terreno"** y despliegue de la hora de arribo.
- Integración con la **Geolocation API** (`obtenerCoordenadasGps`) con estrategia de alta precisión (`enableHighAccuracy: true`) y respaldo automático estándar ante `TIMEOUT` o `POSITION_UNAVAILABLE`, manejo de errores (`GeolocationError`) y botón de contingencia **"Registrar llegada con ubicación de la misión"** (`size="md"`, `min-height: 48px`).
- Invocación tipada al endpoint `POST /api/misiones/{id}/llegada` mediante `apiClient` (`openapi-fetch`) y tipos generados desde OpenAPI (`src/types/api-generated.d.ts`), validación de rangos WGS84 (`validarPayloadLlegadaMision`) y gestión de idempotencia ante respuestas `409 Conflict`.
- Operación **Offline-First** mediante almacenamiento optimista en IndexedDB (`idb`) y cola `outbox` (`REPORTAR_LLEGADA`), sincronización automática y reversión completa con notificación `sgrai:sync-error` ante rechazo diferido en `useConnectivity`, y visualización del estado de cola en `ConnectionStatusBadge` y `MisionEstadoActivoCard`.
- Navegación desde alertas en tiempo real (`NuevaMisionBanner`, `NotificacionesTerrenoContext`), diseño plano institucional (`Flat UI`, esquinas rectas `0px`, tipografía Noto Sans auto-alojada, iconografía `lucide-react` sin emojis, objetivos táctiles `>= 48px`), suite automatizada Vitest y documentación en `docs/`.

---

## 1. Resumen Ejecutivo

Tras los ciclos previos de auditoría (`02/12/2026`, `05/12/2026` y `07/12/2026`), en los que se cerraron `BUG-H42-PWA-01` .. `BUG-H42-PWA-07`, permanecían abiertos **2 defectos** detectados tras la fusión con `origin/develop`: reversión incompleta de `REPORTAR_LLEGADA` ante rechazos diferidos (`BUG-H42-PWA-09`, **Alto**) y regresión CSS en `.dispatchActionsTitle` sobre Patrulla Verificadora junto a encabezados duplicados en `docs/api/contratos-terreno.md` (`BUG-H42-PWA-08`, **Medio**).

Con el commit `fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09)`, se ejecutó el **ciclo final de Re-Test el `08/12/2026 01:20 - 01:21 -03:00`**, confirmando la **resolución integral de `BUG-H42-PWA-08` y `BUG-H42-PWA-09` sin regresiones**:

1. **`BUG-H42-PWA-09` (CORREGIDO):** `useConnectivity.ts` (`L978–1051`) limpia el sufijo pendiente de `hitoLlegada` al confirmar éxito (`201`) o idempotencia (`409`); y ante rechazo terminal (`403`/`409`/`400`/`422`) restaura `fechaLlegada: null`, elimina `datosAdicionales.hitoLlegada`, limpia `sincronizacionPendiente: false`, remueve la acción de `outbox` mediante `eliminarAccionOutbox(accion.id)` antes de llamar `obtenerDetalleMision(misionId)` y emite `sgrai:sync-error`. `misionesService.ts` incorpora `'REPORTAR_LLEGADA'` en `obtenerReferenciasOutboxPendientes()` (`L596`) y depura `hitoLlegada` cuando `!mantenerOptimista` y `!hitoLlegadaRemoto` (`L1239–1243`). `CuadrillaMisionDetailPage` (`page.tsx:76–79, 128–150`) se suscribe a `sgrai:sync-error` mostrando alerta y toast sin duplicar listeners. Cubierto por `4` nuevas pruebas en `useConnectivity.test.ts` (`26/26`), `misionesService.test.ts` (`65/65`) y `CuadrillaDetailPage.test.tsx` (`33/33`).
2. **`BUG-H42-PWA-08` (CORREGIDO):** `src/components/misiones/MisionDetailLayout.module.css:189` restauró la clase `.dispatchActionsTitle` compartida con `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:438`; y `docs/api/contratos-terreno.md` consolidó `POST /api/misiones/{id}/rechazar` en una única subsección `### 2.2` eliminando el bloque duplicado y normalizando la numeración correlativa (`2.1`, `2.1.b`, `2.2`, `2.2.b`, `2.3`, `2.4`, `2.5`, `2.6`).
3. **Suite completa, build y fusión Gitflow (`develop`):** Vitest aprobó `78/78` archivos (`542/542` pruebas, `100%`), el subconjunto dirigido HU-42 aprobó `5/5` archivos (`146/146`), `npm run lint` cerró con `0` errores y `0` advertencias, `npx tsc --noEmit` con `0` errores, `npm run build` con exit code `0` (`9` rutas), `git merge-tree --write-tree HEAD origin/develop` arrojó `0` conflictos (`0571ab69ebd490c080bc771fa61c5f974b969874`) y las pruebas HTTP en vivo (`localhost:3003`) confirmaron protección de perímetro y recursos PWA.

| Indicador / Verificación | Segundo Re-Test (`07/12/2026 13:09`) | Re-Test Final (`08/12/2026 01:21`) | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-42 PWA) | `25` casos (`2` `ABIERTO`, `7` `CORREGIDO`, `16` `APROBADO`) | **`25` casos (`9` `CORREGIDO`, `16` `APROBADO`)** | `100%` de casos ejecutados y aprobados sin observaciones abiertas |
| Defectos abiertos por severidad | `0` Críticos, `1` Alto, `1` Medio | **`0` abiertos** (`1` Crítico, `4` Altos, `4` Medios cerrados) | Todos los defectos (`BUG-H42-PWA-01` .. `09`) verificados como `CORREGIDO` |
| Suite automatizada completa (`npm test -- --run`) | `78` archivos / `538` tests (`16.55s`) | **`78` archivos / `542` tests (`19.37s`)** | `100%` aprobada (`542 passed`) incorporando `4` pruebas de reversión/UI H42 |
| Subconjunto dirigido HU-42 (`npx vitest run` 5 archivos) | `5` archivos / `142` tests (`5.39s`) | **`5` archivos / `146` tests (`10.84s`)** | `CuadrillaDetailPage` (`33`), `misionesService` (`65`), `useConnectivity` (`26`), `offlineQueue` (`15`), `MisionDetalleShared` (`7`) |
| Ejecución filtrada `-t "Reporte de Llegada a Terreno"` | `1` archivo (`7` passed / `531` skipped) | **`1` archivo (`8` passed / `534` skipped, `12.97s`)** | Incluye validación de escucha `sgrai:sync-error` en UI |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | **APROBADO** (`0` errores, `0` advertencias) | Cumple `no-restricted-imports` (`next/font/google` bloqueado) |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, exit `0`) | **APROBADO** (`0` errores, exit `0`) | `0` aserciones `as never` en archivos de producción |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | Next.js `16.3.4` Webpack (`8.9s`, TS `8.7s`, `0` marcadores conflicto) |
| Verificación estática e integración Gitflow | Observado (`.dispatchActionsTitle` / contrato duplicado) | **APROBADO (`0` conflictos, `0` regresiones CSS/Docs)** | `git merge-tree` limpio con `origin/develop`; `0` emojis; `0` bypass tokens |
| Verificación HTTP en vivo (`next start -p 3003`) | **APROBADO** (`307`/`200` y assets PWA `200 OK`) | **APROBADO** (`307`/`200` y assets PWA `200 OK`) | `307` sin cookie a `/terreno/login`; `200 OK` con cookie; `Service-Worker-Allowed: /terreno` |

---

## 2. Registro Técnico de Defectos

### `BUG-H42-PWA-09` — Reversión incompleta de `REPORTAR_LLEGADA` ante rechazo diferido `403`/`409`/`400`/`422`, ausencia de `sgrai:sync-error` y omisión en `obtenerReferenciasOutboxPendientes`
- **Severidad:** **Alta** (Consistencia Offline-First / Integridad de Estado en IndexedDB)
- **Estado:** **CORREGIDO** *(Detectado `07/12/2026`; verificado en Re-Test Final `08/12/2026 01:20 -03:00`)*
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts` (`L978–1051`)
  - `src/services/misionesService.ts` (`L596`, `L1239–1243`)
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (`L76–79`, `L128–157`)
  - `src/hooks/__tests__/useConnectivity.test.ts` (`L750–915`), `src/services/__tests__/misionesService.test.ts` (`L3113–3217`), `src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx` (`L912–950`)
- **Evidencia de Resolución (Re-Test Final `08/12/2026`):**
  1. `useConnectivity.ts:1002-1051` captura `msgServidor`, limpia `fechaLlegada: null`, elimina `datosRestaurados.hitoLlegada`, fija `sincronizacionPendiente: false`, remueve la acción de `outbox` con `eliminarAccionOutbox(accion.id)` antes de llamar `obtenerDetalleMision(misionId)` y emite `sgrai:sync-error`. En éxito/idempotencia `409` (`L978–994`), remueve el sufijo `(Pendiente de sincronizar)`.
  2. `misionesService.ts:596` incorpora `'REPORTAR_LLEGADA'` en `obtenerReferenciasOutboxPendientes()`, y `L1239–1243` limpia `hitoLlegada: undefined` cuando `!hitoLlegadaRemoto && !mantenerOptimista`.
  3. `CuadrillaMisionDetailPage` (`page.tsx:76–79, 128–157`) escucha `sgrai:sync-error` para `REPORTAR_LLEGADA` y muestra error en tarjeta + toast via `toastRef`, recargando el detalle.
  4. Validado con `-t "REPORTAR_LLEGADA"` (`5` passed en `3` archivos), `useConnectivity.test.ts` (`26/26`), `misionesService.test.ts` (`65/65`) y `CuadrillaDetailPage.test.tsx` (`33/33`).

---

### `BUG-H42-PWA-08` — Eliminación accidental de `.dispatchActionsTitle` en `MisionDetailLayout.module.css` (regresión sobre Patrulla) y duplicación de secciones en `contratos-terreno.md`
- **Severidad:** **Media** (Regresión de Integración CSS / Contrato Documental)
- **Estado:** **CORREGIDO** *(Detectado `07/12/2026`; verificado en Re-Test Final `08/12/2026 01:20 -03:00`)*
- **Archivos afectados:**
  - `src/components/misiones/MisionDetailLayout.module.css` (`L189–195`)
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (`L438`, consumidor verificado)
  - `docs/api/contratos-terreno.md` (`L215–465`), `docs/qa/matrices/matriz-pruebas-terreno.md` (`L38–40`)
- **Evidencia de Resolución (Re-Test Final `08/12/2026`):**
  1. `MisionDetailLayout.module.css:189-195` restauró `.dispatchActionsTitle,` compartiendo estilos con `.actionTitle` (`font-size: 1rem; font-weight: 800; color: var(--color-text-dark); margin: 0;`), verificado mediante `rg -n "dispatchActionsTitle" src/`.
  2. `docs/api/contratos-terreno.md` unificó la subsección `### 2.2 Rechazo Motivado de Misión en Terreno (H41, H69)` (`L215`), eliminó el bloque duplicado y reordenó correlativamente `2.1`, `2.1.b`, `2.2`, `2.2.b` (H42), `2.3`, `2.4`, `2.5`, `2.6`.
  3. `docs/qa/matrices/matriz-pruebas-terreno.md:38-40` actualizó las métricas globales a `78` suites y `542` pruebas (`100%`).

---

### `BUG-H42-PWA-07` — Marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css` rompen `npm run build`
- **Severidad:** **Crítica** (Regresión de Merge / Compilación de Producción / Bloqueante CI-CD)
- **Estado:** **CORREGIDO** *(Detectado `05/12/2026`; verificado `07/12/2026` y re-validado `08/12/2026 01:21 -03:00`)*
- **Archivos afectados:** `src/components/misiones/MisionDetailLayout.module.css`, `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (`L590`)
- **Evidencia de Resolución (Re-Test Final `08/12/2026`):**
  `0` marcadores de conflicto en `src`, `docs`, `public`; botón de contingencia en `size="md"` (`min-height: 48px`); `npm run build` exitoso (`exit 0`, `✓ Compiled successfully in 8.9s`, `9` rutas generadas).

---

### `BUG-H42-PWA-01` — Regresión de estado terminal `COMPLETADA` en `409 Conflict`, sobrescritura de `fechaInicio` en `201 Created` y encolamiento indebido ante `422` en `reportarLlegadaCuadrilla`
- **Severidad:** **Alta** (Integridad de Estados ICS / Precisión de Tiempos de Respuesta / Manejo de Errores)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`, `07/12/2026` y `08/12/2026 01:20 -03:00`)*
- **Archivo afectado:** `src/services/misionesService.ts`
- **Evidencia de Resolución:** Lista positiva en `409`, preservación de `fechaInicio` en `201` y rechazo `422` sin encolar vigentes en `misionesService.test.ts` (`65/65`).

---

### `BUG-H42-PWA-02` — Pérdida de bandera `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity`
- **Severidad:** **Alta** (Consistencia Offline-First / Integridad de Caché IndexedDB)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`, `07/12/2026` y `08/12/2026 01:20 -03:00`)*
- **Archivos afectados:** `src/services/misionesService.ts`, `src/hooks/useConnectivity.ts`
- **Evidencia de Resolución:** `obtenerReferenciasOutboxPendientes()` incluye `REPORTAR_LLEGADA`, `obtenerDetalleMision` mantiene `sincronizacionPendiente` solo mientras hay envío pendiente y `useConnectivity.ts` conserva manejador único de `RECHAZAR_MISION` (`26/26`).

---

### `BUG-H42-PWA-03` — Error `HTTP 404` por doble prefijo `/terreno/terreno/` al navegar desde `NuevaMisionBanner` en la bandeja de Cuadrilla
- **Severidad:** **Alta** (Funcional / Navegación Crítica hacia Flujo H40/H42)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`, `07/12/2026` y `08/12/2026 01:20 -03:00`)*
- **Archivo afectado:** `src/app/(terreno)/cuadrilla/misiones/page.tsx` (`L167`)
- **Evidencia de Resolución:** Enlace relativo `/cuadrilla/misiones/{id}` alineado con `basePath: "/terreno"`; pruebas de bandeja en verde.

---

### `BUG-H42-PWA-04` — Aserción evasiva `as never` en llamada OpenAPI y desalineación documental del contrato H42 en `docs/`
- **Severidad:** **Media** (Contrato OpenAPI / Tipado Estricto / Documentación Técnica y QA)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`, `07/12/2026` y `08/12/2026 01:20 -03:00`)*
- **Archivos afectados:** `src/services/misionesService.ts`, `docs/api/contratos-terreno.md`, `docs/qa/matrices/matriz-pruebas-terreno.md`
- **Evidencia de Resolución:** `0` `as never` en archivos de producción (`tsc` `exit 0`), `contratos-terreno.md §2.2.b` y `matriz-pruebas-terreno.md` (`78` / `542`) actualizados.

---

### `BUG-H42-PWA-05` — Bajo contraste cromático en botón `"Llegada a Terreno"`, altura táctil insuficiente en botón de contingencia y asimetría de layout
- **Severidad:** **Media** (Accesibilidad WCAG AA / Ergonomía de Terreno `AGENTS.md §2`)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`, `07/12/2026` y `08/12/2026 01:20 -03:00`)*
- **Archivos afectados:** `src/app/(terreno)/cuadrilla/misiones/[id]/CuadrillaDetailPage.module.css`, `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx`, `src/app/(terreno)/layout.tsx`
- **Evidencia de Resolución:** Contraste `#24272B`/`#4FAE9B` (`5.61:1`), `size="md"` + `min-height: 48px` y ancho completo en ruta de cuadrilla vigentes.

---

### `BUG-H42-PWA-06` — Cobertura insuficiente de pruebas automatizadas para Geolocation API, RBAC/offline H42 y brecha en fallback de `socketClient.ts` / reconciliación de Cuadrilla
- **Severidad:** **Media** (Aseguramiento de Calidad / Cobertura de Pruebas / Tiempo Real)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`, `07/12/2026` y `08/12/2026 01:20 -03:00`)*
- **Archivos afectados:** `src/services/__tests__/misionesService.test.ts`, `src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx`, `src/lib/socket/socketClient.ts`, `src/context/NotificacionesTerrenoContext.tsx`
- **Evidencia de Resolución:** `5/5` tests `obtenerCoordenadasGps`, `33/33` tests en `CuadrillaDetailPage.test.tsx`, origen dinámico en `socketClient.ts` y reconciliación de cuadrilla vigentes.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H42-PWA-09` | Reversión incompleta de `REPORTAR_LLEGADA` ante rechazo diferido `403`/`409`/`400`/`422`, ausencia de `sgrai:sync-error` y omisión en `obtenerReferenciasOutboxPendientes` | Offline-First / Manejo de Errores | Hooks / Servicios / UI | Alta | Misión `EN_CURSO` sin arribo remoto con `REPORTAR_LLEGADA` pendiente en `outbox` y `fechaLlegada`/`hitoLlegada` locales | Respuestas `403`, `409`, `400`, `422` al drenar `outbox`; `obtenerDetalleMision` con/sin outbox; evento `sgrai:sync-error` en UI | Limpia `fechaLlegada: null` y `hitoLlegada`, elimina acción del `outbox` antes de reconciliar, emite `sgrai:sync-error` con toast/alerta e incluye `REPORTAR_LLEGADA` en `obtenerReferenciasOutboxPendientes` | Verificado en Re-Test Final `08/12/2026`: `useConnectivity.test.ts` (`26/26`), `misionesService.test.ts` (`65/65`) y `CuadrillaDetailPage.test.tsx` (`33/33`) validan reversión, outbox, alerta y toast (`5` tests en `-t "REPORTAR_LLEGADA"`) | CORREGIDO | 07/12/2026 13:07 | 08/12/2026 01:20 | fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09) |
| `BUG-H42-PWA-08` | Eliminación accidental de `.dispatchActionsTitle` en `MisionDetailLayout.module.css` (regresión Patrulla) y duplicación en `contratos-terreno.md` | Regresión Merge / Contrato Documental | Estática / CSS / Docs | Media | Rama `feature/H42-reporte-llegada-cuadrilla` comparada frente a `origin/develop` | `rg -n dispatchActionsTitle src/`, `rg -n "^### 2\." docs/api/contratos-terreno.md`, `git merge-tree --write-tree HEAD origin/develop` | Conservar `.dispatchActionsTitle` para `patrulla/misiones/[id]/page.tsx:438`, mantener numeración correlativa sin duplicar `H41`/`H69` y fusión limpia con `develop` | Verificado en Re-Test Final `08/12/2026`: `.dispatchActionsTitle` restaurada (`L189`), `contratos-terreno.md` unificada (`2.1`, `2.1.b`, `2.2`, `2.2.b`, `2.3`..`2.6`), `matriz-pruebas-terreno.md` en `78` / `542` y `0` conflictos (`0571ab69`) | CORREGIDO | 07/12/2026 13:08 | 08/12/2026 01:20 | fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09) |
| `BUG-H42-PWA-07` | Marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css` rompen `npm run build` | Build / Regresión Merge | Sistema / CSS | Crítica | Rama `feature/H42-reporte-llegada-cuadrilla` tras integrar `origin/develop` | Escaneo de marcadores de conflicto Git en `src docs public` y `npm run build` | Hoja CSS válida libre de marcadores Git y build productivo exitoso (`exit 0`) | Verificado en Re-Test Final `08/12/2026`: `OK: sin marcadores conflicto`, `size="md"` en contingencia y `npm run build` `exit 0` (`9` rutas) | CORREGIDO | 05/12/2026 20:40 | 08/12/2026 01:21 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `BUG-H42-PWA-01` | Regresión de estado terminal `COMPLETADA` en `409`, sobrescritura de `fechaInicio` en `201` y encolamiento indebido en `422` en `reportarLlegadaCuadrilla` | Funcional / Regla ICS | Servicios | Alta | Misión aceptada (`fechaInicio` previa) o en estado terminal `COMPLETADA`; respuestas HTTP `201`, `409` y `422` | `POST /api/misiones/{id}/llegada` con `409 ("...estado COMPLETADA")`, `201 (registradoEn)` o `422` | `409` terminal lanza `MisionServiceError(409)` sin pasar a `EN_CURSO`; `201` conserva `misionBase.fechaInicio`; `422` lanza error sin encolar | Verificado vigente en Re-Test Final `08/12/2026`: `misionesService.test.ts` (`65/65`) mantiene lista positiva `409`, `fechaInicio` y rechazo `422` | CORREGIDO | 02/12/2026 20:40 | 08/12/2026 01:20 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-02` | Pérdida de `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity` | Offline-First / Persistencia | Servicios / Hooks | Alta | Misión `EN_CURSO` con `REPORTAR_LLEGADA` pendiente en `outbox` y `sincronizacionPendiente: true` | `GET /api/misiones/{id}` (`estado: EN_CURSO` sin hito `LLEGADA_TERRENO`); drenado `RECHAZAR_MISION` con `403`/`409` | `obtenerDetalleMision` preserva `sincronizacionPendiente: true` hasta sincronizar llegada; `useConnectivity` sin bloque duplicado | Verificado vigente en Re-Test Final `08/12/2026`: `misionesService.ts` conserva `sincronizacionPendiente` (`REPORTAR_LLEGADA` en `outbox`) y `useConnectivity.test.ts` (`26/26`) pasa al `100%` | CORREGIDO | 02/12/2026 20:40 | 08/12/2026 01:20 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-03` | Error HTTP `404` por doble prefijo `/terreno/terreno/` en `NuevaMisionBanner` desde bandeja `/cuadrilla/misiones` | Funcional / Navegación | Integración / Componentes | Alta | `next.config.ts` con `basePath: "/terreno"` y alerta `mision:asignada` en `CuadrillaMisionesPage` | `urlDetalle` en `CuadrillaMisionesPage.tsx:167` y `CuadrillaMisionesPage.test.tsx` | `urlDetalle` debe ser ruta relativa `/cuadrilla/misiones/{id}` para evitar doble prefijo `basePath` | Verificado vigente en Re-Test Final `08/12/2026`: ruta relativa `/cuadrilla/misiones/{id}` sin regresiones | CORREGIDO | 02/12/2026 20:43 | 08/12/2026 01:20 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-04` | Uso de `as never` en `apiClient.POST('/api/misiones/{id}/llegada')` y desalineación de contrato/métricas en `docs/` | Contrato OpenAPI / Documental | Estática / Documentación | Media | Archivo `src/services/misionesService.ts`, `api-generated.d.ts`, `contratos-terreno.md` y `matriz-pruebas-terreno.md` | `rg -n "as never" src/` y revisión de `contratos-terreno.md` / `matriz-pruebas-terreno.md` | Tipado estricto sin `as never`; documentación refleja `{ latitud, longitud, observaciones? }` y métricas reales | Verificado vigente en Re-Test Final `08/12/2026`: `0` `as never` en producción (`tsc` `0`), contrato `2.2.b` vigente y matriz QA en `78` / `542` | CORREGIDO | 02/12/2026 20:41 | 08/12/2026 01:20 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-05` | Bajo contraste (`2.67:1`) en `.arrivalButton`, botón de contingencia `< 48px` (`44px`) y exclusión de ancho completo en `TerrenoLayout` | UI / Accesibilidad / Ergonomía | Estática / CSS | Media | Hojas CSS `CuadrillaDetailPage.module.css`, `Button.module.css` y `src/app/(terreno)/layout.tsx` | `.arrivalButton` (`L28–34`), `size="md"` + `.contingencyButton` (`L52–55`) y `RUTAS_ANCHO_COMPLETO` | Contraste >= `4.5:1` (WCAG AA), botones de acción >= `48px` y layout homologado entre patrulla y cuadrilla | Verificado vigente en Re-Test Final `08/12/2026`: contraste `#24272B`/`#4FAE9B` (`5.61:1`), `size="md"` (`min-height: 48px`) y ancho completo activos | CORREGIDO | 02/12/2026 20:41 | 08/12/2026 01:20 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `BUG-H42-PWA-06` | Cobertura ausente de `obtenerCoordenadasGps`, RBAC/offline H42 en `CuadrillaDetailPage.test.tsx` y fallback `localhost:3001` en `socketClient.ts` | Cobertura / Tiempo Real | Unitaria / Integración | Media | Suites `misionesService.test.ts`, `CuadrillaDetailPage.test.tsx`, `socketClient.ts` y `NotificacionesTerrenoContext.tsx` | Bloques `obtenerCoordenadasGps`, H42 UI, `socketClient.ts` y `reconciliarMisiones()` | Cobertura explícita de éxito/errores GPS, RBAC/offline/errores H42 en UI, origen dinámico en socket y reconciliación cuadrilla | Verificado vigente en Re-Test Final `08/12/2026`: `5/5` tests GPS, `8/8` en `-t "Reporte de Llegada a Terreno"`, `socketClient.ts` y reconciliación cuadrilla aprobados | CORREGIDO | 02/12/2026 20:42 | 08/12/2026 01:20 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `CP-H42-PWA-01` | Prioridad de flujo H40 sobre H42: ocultar `"Llegada a Terreno"` mientras la misión está `DESPACHADA` y mostrar `"Aceptar Asignación"` | Funcional / UI (CA-1) | Componentes | Alta | Usuario `DELEGADO_CUADRILLA` con permiso `misiones:terreno:ejecutar`, `unidadActiva: true` y misión `DESPACHADA` | `CuadrillaMisionDetailPage` renderizada con `mockMisionDespachada` (`estado: 'DESPACHADA'`) | Se muestra `"Aceptar Asignación"` y `"Rechazar Misión"`; el botón `"Llegada a Terreno"` permanece oculto hasta aceptar | Verificado en Re-Test Final `08/12/2026` en `CuadrillaDetailPage.test.tsx` (`33/33` passed) | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts |
| `CP-H42-PWA-02` | Habilitación del botón destacado `"Llegada a Terreno"` tras aceptar la asignación (estado `EN_CURSO` sin arribo previo) | Funcional / UI (CA-1) | Componentes | Crítica | Misión en estado `EN_CURSO` sin `fechaLlegada` ni `datosAdicionales.hitoLlegada`, `unidadActiva: true` y permiso `misiones:terreno:ejecutar` | `mockMisionEnCursoSinLlegada` (`estado: 'EN_CURSO'`, `fechaLlegada: null`) | Renderiza tarjeta `"Confirmación de arribo"` con botón destacado `"Llegada a Terreno"` | Verificado en Re-Test Final `08/12/2026` en `CuadrillaDetailPage.test.tsx` (`33/33` passed) | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-03` | Ocultamiento de `"Llegada a Terreno"` y modo `"Solo lectura"` en misiones `COMPLETADA`, `RECHAZADA` o con cuadrilla desactivada | Seguridad / Regla Negocio | Componentes | Alta | Misión en estado `COMPLETADA` o unidad desactivada (`unidadActiva: false`) | `mockMisionCompletada` (`estado: 'COMPLETADA'`) | No renderiza `"Llegada a Terreno"` y muestra aviso `"Solo lectura"` | Verificado en Re-Test Final `08/12/2026` en `CuadrillaDetailPage.test.tsx` (`33/33` passed) | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-04` | Invocación online a `POST /api/misiones/{id}/llegada` con respuesta `201 Created`, toast y transición a `"En Trabajos de Terreno"` | Funcional / Integración (CA-2, CA-3) | Servicios / Componentes | Crítica | `navigator.onLine = true`, misión `EN_CURSO` y coordenadas válidas `{ latitud: -39.81422, longitud: -73.24591 }` | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y clic en `"Llegada a Terreno"` | Envía `POST` a `/api/misiones/{id}/llegada`, persiste `estado: 'EN_CURSO'` y `fechaLlegada`, emite toast `"Llegada registrada"` y muestra `"En Trabajos de Terreno"` | `misionesService.test.ts` (`65/65`) y `CuadrillaDetailPage.test.tsx` (`33/33`) aprueban flujo online en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-05` | Validación estricta de rangos WGS84 (`[-90, 90]` / `[-180, 180]`) y sanitización de `observaciones` en `validarPayloadLlegadaMision` | Validación / Negativa | Unitaria | Alta | Función `validarPayloadLlegadaMision` importada desde `src/services/misionesService.ts` | Válido `{ latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }`; inválidos `latitud: -95`, `longitud: 200` | Acepta coordenadas válidas recortando `observaciones`; lanza `MisionServiceError(400)` ante latitud/longitud fuera de rango | `misionesService.test.ts` aprueba `3/3` pruebas en `-t "validarPayloadLlegadaMision"` en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-06` | Manejo de error `GeolocationError` (permiso denegado / timeout / indisponibilidad) y flujo de contingencia con ubicación georreferenciada de la misión | Hardware / Resiliencia (CA-2) | Componentes / Servicios | Alta | Misión `EN_CURSO` con `coordenadas: { lat: -39.81422, lng: -73.24591 }` y fallo GPS (`PERMISO_DENEGADO`) | Mocks de `navigator.geolocation.getCurrentPosition` y clic en botón de contingencia | Muestra alerta `role="alert"`, ejecuta fallback en timeout y habilita `"Registrar llegada con ubicación de la misión"` | Verificado en `CuadrillaDetailPage.test.tsx` (`33/33`) y `5/5` pruebas `obtenerCoordenadasGps` en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42) |
| `CP-H42-PWA-07` | Manejo idempotente de `409 Conflict` cuando la llegada ya había sido reportada previamente en el servidor | Concurrencia / Idempotencia | Servicios | Alta | Misión reportada doblemente; API responde `409` con `"La llegada a terreno ya fue reportada"` | `response: { status: 409 }`, `error: { message: 'La llegada a terreno ya fue reportada' }` | Retorna `yaReportadaPreviamente: true`, `enColaOffline: false`, estado `EN_CURSO` y persiste localmente sin error bloqueante | Verificado en `misionesService.test.ts` (`65/65`) y `useConnectivity.test.ts` (`26/26`, idempotencia `409`) en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-08` | Rechazo explícito ante `403 Forbidden` sin encolar mutación en `outbox` | Seguridad / RBAC (CA-7) | Servicios / Componentes | Crítica | Usuario sin permiso `misiones:terreno:ejecutar` o no delegado de la cuadrilla; API responde `403` | `response: { status: 403 }`, `error: { message: 'No es el delegado asignado' }` y renderizado sin permiso | Lanza `MisionServiceError(403)` sin guardar estado optimista ni encolar `REPORTAR_LLEGADA`; oculta botón en UI | Verificado en `misionesService.test.ts` (`65/65`) y `CuadrillaDetailPage.test.tsx` (`33/33`) en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-09` | Persistencia optimista en IndexedDB y encolamiento `REPORTAR_LLEGADA` en `outbox` sin cobertura celular (`navigator.onLine === false`) | Offline-First / Persistencia | Servicios / Componentes | Crítica | Dispositivo sin señal (`navigator.onLine = false`) y coordenadas capturadas | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y flujo offline UI con `onLine = false` | Guarda localmente `estado: 'EN_CURSO'`, `sincronizacionPendiente: true` y encola `{ tipo: 'REPORTAR_LLEGADA', metodo: 'POST' }` | Verificado en `misionesService.test.ts` (`65/65`) y `CuadrillaDetailPage.test.tsx` (`33/33`) en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-10` | Drenado automático exitoso (`201`) y reversión diferida (`403`/`409`/`400`/`422`) de acción `REPORTAR_LLEGADA` desde `outbox` al reconectar | Offline-First / Sincronización | Hooks / IndexedDB | Crítica | Acción `REPORTAR_LLEGADA` en `outbox` y misión local con `sincronizacionPendiente: true` | `POST /api/misiones/{id}/llegada` mockeado con `201`, `409` idempotente y rechazos `403`/`409`/`400`/`422` | En `201`/`409` idempotente actualiza `fechaLlegada` y limpia pendiente; ante rechazo terminal revierte estado y emite `sgrai:sync-error` | Verificado en `useConnectivity.test.ts` (`26/26`, `5` en `-t "REPORTAR_LLEGADA"`) y `offlineQueue.test.ts` (`15/15`) en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:21 | fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09) |
| `CP-H42-PWA-11` | Mapeo de hito `LLEGADA_TERRENO` desde `GET /api/misiones/{id}` y renderizado destacado en `MisionBitacoraTimeline` | Integración / UI (CA-4, CA-6) | Servicios / Componentes | Alta | Respuesta `GET /api/misiones/{id}` con hito `LLEGADA_TERRENO` en `bitacoraTiempos` | Hito `{ hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }` | `obtenerDetalleMision` extrae `fechaLlegada`; `MisionBitacoraTimeline` destaca `"Llegada a Terreno"` con coordenadas y responsable | Verificado en `misionesService.test.ts` (`65/65`) y `MisionDetalleShared.test.tsx` (`7/7`) en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:39 | 08/12/2026 01:20 | feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla |
| `CP-H42-PWA-12` | Protección perimetral en `src/proxy.ts` (redirección a `/terreno/login` sin cookie vs `200 OK` con cookie en `/cuadrilla/misiones/[id]`) | Seguridad / Perímetro | Sistema / HTTP | Alta | Servidor Next.js productivo compilado con `npx next start -p 3003` | `GET /terreno/cuadrilla/misiones/70000000-...-0001` sin cookie vs con cookie `sgrai_auth_token` | `307 Temporary Redirect` hacia `/terreno/login?returnUrl=...` sin cookie; `200 OK` con cookie | Verificado en vivo en Re-Test Final `08/12/2026 01:21` sobre `localhost:3003`: `307` sin cookie y `200 OK` (`text/html`) con cookie | APROBADO | 02/12/2026 20:43 | 08/12/2026 01:21 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `CP-H42-PWA-13` | Compilación TypeScript (`tsc --noEmit`), empaquetado productivo Next.js (`npm run build`) y análisis ESLint (`npm run lint`) | Estática / Compilación | Sistema | Alta | Rama `feature/H42-reporte-llegada-cuadrilla` con dependencias instaladas | Comandos `npx tsc --noEmit`, `npm run lint`, `npm run build` | Exit code `0` en las tres herramientas, `0` errores/warnings ESLint y artefacto productivo generado | Re-Test Final `08/12/2026 01:20 - 01:21` exitoso: `tsc` `exit 0`, `lint` `0` warnings y `npm run build` `exit 0` (`8/8` estáticas, `9` rutas) | APROBADO | 02/12/2026 20:40 | 08/12/2026 01:21 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `CP-H42-PWA-14` | Verificación de diseño plano (`0px`), iconografía exclusiva `lucide-react` (`0` emojis) y tipografía Noto Sans auto-alojada (`next/font/local`) | UI / Estándar Visual | Estática / CSS | Media | Código fuente en `src/`, `layout.tsx`, `tokens.css`, `MisionDetailLayout.module.css` y `CuadrillaDetailPage.module.css` | Búsqueda regex de emojis, `next/font/google`, `border-radius` y `.dispatchActionsTitle` | `0` emojis en `src/`, `0` imports de `next/font/google`, esquinas rectas `0px` y estilos compartidos íntegros | Verificado en Re-Test Final `08/12/2026`: `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`, `.dispatchActionsTitle` restaurada | APROBADO | 02/12/2026 20:40 | 08/12/2026 01:20 | fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09) |
| `CP-H42-PWA-15` | Verificación de infraestructura PWA: headers de `public/sw.js` (`Service-Worker-Allowed: /terreno`) y `manifest.webmanifest` | Infraestructura PWA | Sistema / HTTP | Media | Servidor Next.js productivo compilado ejecutándose con `npx next start -p 3003` | `GET /terreno/sw.js` y `GET /terreno/manifest.webmanifest` | `sw.js` con `Service-Worker-Allowed: /terreno` y `Cache-Control: no-cache`; `manifest` válido en `es-CL` | Verificado en vivo en Re-Test Final `08/12/2026 01:21`: `200 OK` en `/terreno/sw.js` (`Service-Worker-Allowed: /terreno`) y `/terreno/manifest.webmanifest` (`es-CL`) | APROBADO | 02/12/2026 20:43 | 08/12/2026 01:21 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `CP-H42-PWA-16` | Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (`AGENTS.md §5`) y contratos alineados | Documentación | Documental | Media | Archivos `docs/manuals/H42-reporte-llegada-cuadrilla.md`, `docs/api/contratos-terreno.md` y `matriz-pruebas-terreno.md` | Revisión frente a `AGENTS.md §5` y numeración/métricas de contratos y matriz QA | Manual completo sin conexión/GPS, `contratos-terreno.md` sin duplicados y `matriz-pruebas-terreno.md` alineada | Manual (`65` líneas), `contratos-terreno.md` (`2.1`..`2.6`) y `matriz-pruebas-terreno.md` (`78` / `542`) verificados en Re-Test Final `08/12/2026` | APROBADO | 02/12/2026 20:38 | 08/12/2026 01:20 | fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09) |

---

## 4. Bloque TSV Consolidado (Exportable a Hoja de Cálculo)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H42-PWA-09	Reversión incompleta de REPORTAR_LLEGADA ante rechazo diferido 403/409/400/422, ausencia de sgrai:sync-error y omisión en obtenerReferenciasOutboxPendientes	Offline-First / Manejo de Errores	Hooks / Servicios / UI	Alta	Misión EN_CURSO sin arribo remoto con REPORTAR_LLEGADA pendiente en outbox y fechaLlegada/hitoLlegada locales	Respuestas 403, 409, 400, 422 al drenar outbox; obtenerDetalleMision con/sin outbox; evento sgrai:sync-error en UI	Limpia fechaLlegada: null y hitoLlegada, elimina acción del outbox antes de reconciliar, emite sgrai:sync-error con toast/alerta e incluye REPORTAR_LLEGADA en obtenerReferenciasOutboxPendientes	Verificado en Re-Test Final 08/12/2026: useConnectivity.test.ts (26/26), misionesService.test.ts (65/65) y CuadrillaDetailPage.test.tsx (33/33) validan reversión, outbox, alerta y toast (5 tests en -t "REPORTAR_LLEGADA")	CORREGIDO	07/12/2026 13:07	08/12/2026 01:20	fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09)
BUG-H42-PWA-08	Eliminación accidental de .dispatchActionsTitle en MisionDetailLayout.module.css (regresión Patrulla) y duplicación en contratos-terreno.md	Regresión Merge / Contrato Documental	Estática / CSS / Docs	Media	Rama feature/H42-reporte-llegada-cuadrilla comparada frente a origin/develop	rg -n dispatchActionsTitle src/, rg -n "^### 2\." docs/api/contratos-terreno.md, git merge-tree --write-tree HEAD origin/develop	Conservar .dispatchActionsTitle para patrulla/misiones/[id]/page.tsx:438, mantener numeración correlativa sin duplicar H41/H69 y fusión limpia con develop	Verificado en Re-Test Final 08/12/2026: .dispatchActionsTitle restaurada (L189), contratos-terreno.md unificada (2.1, 2.1.b, 2.2, 2.2.b, 2.3..2.6), matriz-pruebas-terreno.md en 78 / 542 y 0 conflictos (0571ab69)	CORREGIDO	07/12/2026 13:08	08/12/2026 01:20	fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09)
BUG-H42-PWA-07	Marcadores de conflicto Git sin resolver en MisionDetailLayout.module.css rompen npm run build	Build / Regresión Merge	Sistema / CSS	Crítica	Rama feature/H42-reporte-llegada-cuadrilla tras integrar origin/develop	Escaneo de marcadores de conflicto Git en src docs public y npm run build	Hoja CSS válida libre de marcadores Git y build productivo exitoso (exit 0)	Verificado en Re-Test Final 08/12/2026: OK: sin marcadores conflicto, size="md" en contingencia y npm run build exit 0 (9 rutas)	CORREGIDO	05/12/2026 20:40	08/12/2026 01:21	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
BUG-H42-PWA-01	Regresión de estado terminal COMPLETADA en 409, sobrescritura de fechaInicio en 201 y encolamiento indebido en 422 en reportarLlegadaCuadrilla	Funcional / Regla ICS	Servicios	Alta	Misión aceptada (fechaInicio previa) o en estado terminal COMPLETADA; respuestas HTTP 201, 409 y 422	POST /api/misiones/{id}/llegada con 409 ("...estado COMPLETADA"), 201 (registradoEn) o 422	409 terminal lanza MisionServiceError(409) sin pasar a EN_CURSO; 201 conserva misionBase.fechaInicio; 422 lanza error sin encolar	Verificado vigente en Re-Test Final 08/12/2026: misionesService.test.ts (65/65) mantiene lista positiva 409, fechaInicio y rechazo 422	CORREGIDO	02/12/2026 20:40	08/12/2026 01:20	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-02	Pérdida de sincronizacionPendiente en obtenerDetalleMision tras llegada offline y bloque duplicado RECHAZAR_MISION en useConnectivity	Offline-First / Persistencia	Servicios / Hooks	Alta	Misión EN_CURSO con REPORTAR_LLEGADA pendiente en outbox y sincronizacionPendiente: true	GET /api/misiones/{id} (estado: EN_CURSO sin hito LLEGADA_TERRENO); drenado RECHAZAR_MISION con 403/409	obtenerDetalleMision preserva sincronizacionPendiente: true hasta sincronizar llegada; useConnectivity sin bloque duplicado	Verificado vigente en Re-Test Final 08/12/2026: misionesService.ts conserva sincronizacionPendiente (REPORTAR_LLEGADA en outbox) y useConnectivity.test.ts (26/26) pasa al 100%	CORREGIDO	02/12/2026 20:40	08/12/2026 01:20	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-03	Error HTTP 404 por doble prefijo /terreno/terreno/ en NuevaMisionBanner desde bandeja /cuadrilla/misiones	Funcional / Navegación	Integración / Componentes	Alta	next.config.ts con basePath: "/terreno" y alerta mision:asignada en CuadrillaMisionesPage	urlDetalle en CuadrillaMisionesPage.tsx:167 y CuadrillaMisionesPage.test.tsx	urlDetalle debe ser ruta relativa /cuadrilla/misiones/{id} para evitar doble prefijo basePath	Verificado vigente en Re-Test Final 08/12/2026: ruta relativa /cuadrilla/misiones/{id} sin regresiones	CORREGIDO	02/12/2026 20:43	08/12/2026 01:20	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-04	Uso de as never en apiClient.POST('/api/misiones/{id}/llegada') y desalineación de contrato/métricas en docs/	Contrato OpenAPI / Documental	Estática / Documentación	Media	Archivo src/services/misionesService.ts, api-generated.d.ts, contratos-terreno.md y matriz-pruebas-terreno.md	rg -n "as never" src/ y revisión de contratos-terreno.md / matriz-pruebas-terreno.md	Tipado estricto sin as never; documentación refleja { latitud, longitud, observaciones? } y métricas reales	Verificado vigente en Re-Test Final 08/12/2026: 0 as never en producción (tsc 0), contrato 2.2.b vigente y matriz QA en 78 / 542	CORREGIDO	02/12/2026 20:41	08/12/2026 01:20	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-05	Bajo contraste (2.67:1) en .arrivalButton, botón de contingencia < 48px (44px) y exclusión de ancho completo en TerrenoLayout	UI / Accesibilidad / Ergonomía	Estática / CSS	Media	Hojas CSS CuadrillaDetailPage.module.css, Button.module.css y src/app/(terreno)/layout.tsx	.arrivalButton (L28-34), size="md" + .contingencyButton (L52-55) y RUTAS_ANCHO_COMPLETO	Contraste >= 4.5:1 (WCAG AA), botones de acción >= 48px y layout homologado entre patrulla y cuadrilla	Verificado vigente en Re-Test Final 08/12/2026: contraste #24272B/#4FAE9B (5.61:1), size="md" (min-height: 48px) y ancho completo activos	CORREGIDO	02/12/2026 20:41	08/12/2026 01:20	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
BUG-H42-PWA-06	Cobertura ausente de obtenerCoordenadasGps, RBAC/offline H42 en CuadrillaDetailPage.test.tsx y fallback localhost:3001 en socketClient.ts	Cobertura / Tiempo Real	Unitaria / Integración	Media	Suites misionesService.test.ts, CuadrillaDetailPage.test.tsx, socketClient.ts y NotificacionesTerrenoContext.tsx	Bloques obtenerCoordenadasGps, H42 UI, socketClient.ts y reconciliarMisiones()	Cobertura explícita de éxito/errores GPS, RBAC/offline/errores H42 en UI, origen dinámico en socket y reconciliación cuadrilla	Verificado vigente en Re-Test Final 08/12/2026: 5/5 tests GPS, 8/8 en -t "Reporte de Llegada a Terreno", socketClient.ts y reconciliación cuadrilla aprobados	CORREGIDO	02/12/2026 20:42	08/12/2026 01:20	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
CP-H42-PWA-01	Prioridad de flujo H40 sobre H42: ocultar "Llegada a Terreno" mientras la misión está DESPACHADA y mostrar "Aceptar Asignación"	Funcional / UI (CA-1)	Componentes	Alta	Usuario DELEGADO_CUADRILLA con permiso misiones:terreno:ejecutar, unidadActiva: true y misión DESPACHADA	CuadrillaMisionDetailPage renderizada con mockMisionDespachada (estado: 'DESPACHADA')	Se muestra "Aceptar Asignación" y "Rechazar Misión"; el botón "Llegada a Terreno" permanece oculto hasta aceptar	Verificado en Re-Test Final 08/12/2026 en CuadrillaDetailPage.test.tsx (33/33 passed)	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts
CP-H42-PWA-02	Habilitación del botón destacado "Llegada a Terreno" tras aceptar la asignación (estado EN_CURSO sin arribo previo)	Funcional / UI (CA-1)	Componentes	Crítica	Misión en estado EN_CURSO sin fechaLlegada ni datosAdicionales.hitoLlegada, unidadActiva: true y permiso misiones:terreno:ejecutar	mockMisionEnCursoSinLlegada (estado: 'EN_CURSO', fechaLlegada: null)	Renderiza tarjeta "Confirmación de arribo" con botón destacado "Llegada a Terreno"	Verificado en Re-Test Final 08/12/2026 en CuadrillaDetailPage.test.tsx (33/33 passed)	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-03	Ocultamiento de "Llegada a Terreno" y modo "Solo lectura" en misiones COMPLETADA, RECHAZADA o con cuadrilla desactivada	Seguridad / Regla Negocio	Componentes	Alta	Misión en estado COMPLETADA o unidad desactivada (unidadActiva: false)	mockMisionCompletada (estado: 'COMPLETADA')	No renderiza "Llegada a Terreno" y muestra aviso "Solo lectura"	Verificado en Re-Test Final 08/12/2026 en CuadrillaDetailPage.test.tsx (33/33 passed)	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-04	Invocación online a POST /api/misiones/{id}/llegada con respuesta 201 Created, toast y transición a "En Trabajos de Terreno"	Funcional / Integración (CA-2, CA-3)	Servicios / Componentes	Crítica	navigator.onLine = true, misión EN_CURSO y coordenadas válidas { latitud: -39.81422, longitud: -73.24591 }	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y clic en "Llegada a Terreno"	Envía POST a /api/misiones/{id}/llegada, persiste estado: 'EN_CURSO' y fechaLlegada, emite toast "Llegada registrada" y muestra "En Trabajos de Terreno"	misionesService.test.ts (65/65) y CuadrillaDetailPage.test.tsx (33/33) aprueban flujo online en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-05	Validación estricta de rangos WGS84 ([-90, 90] / [-180, 180]) y sanitización de observaciones en validarPayloadLlegadaMision	Validación / Negativa	Unitaria	Alta	Función validarPayloadLlegadaMision importada desde src/services/misionesService.ts	Válido { latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }; inválidos latitud: -95, longitud: 200	Acepta coordenadas válidas recortando observaciones; lanza MisionServiceError(400) ante latitud/longitud fuera de rango	misionesService.test.ts aprueba 3/3 pruebas en -t "validarPayloadLlegadaMision" en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-06	Manejo de error GeolocationError (permiso denegado / timeout / indisponibilidad) y flujo de contingencia con ubicación georreferenciada de la misión	Hardware / Resiliencia (CA-2)	Componentes / Servicios	Alta	Misión EN_CURSO con coordenadas: { lat: -39.81422, lng: -73.24591 } y fallo GPS (PERMISO_DENEGADO)	Mocks de navigator.geolocation.getCurrentPosition y clic en botón de contingencia	Muestra alerta role="alert", ejecuta fallback en timeout y habilita "Registrar llegada con ubicación de la misión"	Verificado en CuadrillaDetailPage.test.tsx (33/33) y 5/5 pruebas obtenerCoordenadasGps en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42)
CP-H42-PWA-07	Manejo idempotente de 409 Conflict cuando la llegada ya había sido reportada previamente en el servidor	Concurrencia / Idempotencia	Servicios	Alta	Misión reportada doblemente; API responde 409 con "La llegada a terreno ya fue reportada"	response: { status: 409 }, error: { message: 'La llegada a terreno ya fue reportada' }	Retorna yaReportadaPreviamente: true, enColaOffline: false, estado EN_CURSO y persiste localmente sin error bloqueante	Verificado en misionesService.test.ts (65/65) y useConnectivity.test.ts (26/26, idempotencia 409) en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-08	Rechazo explícito ante 403 Forbidden sin encolar mutación en outbox	Seguridad / RBAC (CA-7)	Servicios / Componentes	Crítica	Usuario sin permiso misiones:terreno:ejecutar o no delegado de la cuadrilla; API responde 403	response: { status: 403 }, error: { message: 'No es el delegado asignado' } y renderizado sin permiso	Lanza MisionServiceError(403) sin guardar estado optimista ni encolar REPORTAR_LLEGADA; oculta botón en UI	Verificado en misionesService.test.ts (65/65) y CuadrillaDetailPage.test.tsx (33/33) en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-09	Persistencia optimista en IndexedDB y encolamiento REPORTAR_LLEGADA en outbox sin cobertura celular (navigator.onLine === false)	Offline-First / Persistencia	Servicios / Componentes	Crítica	Dispositivo sin señal (navigator.onLine = false) y coordenadas capturadas	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y flujo offline UI con onLine = false	Guarda localmente estado: 'EN_CURSO', sincronizacionPendiente: true y encola { tipo: 'REPORTAR_LLEGADA', metodo: 'POST' }	Verificado en misionesService.test.ts (65/65) y CuadrillaDetailPage.test.tsx (33/33) en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-10	Drenado automático exitoso (201) y reversión diferida (403/409/400/422) de acción REPORTAR_LLEGADA desde outbox al reconectar	Offline-First / Sincronización	Hooks / IndexedDB	Crítica	Acción REPORTAR_LLEGADA en outbox y misión local con sincronizacionPendiente: true	POST /api/misiones/{id}/llegada mockeado con 201, 409 idempotente y rechazos 403/409/400/422	En 201/409 idempotente actualiza fechaLlegada y limpia pendiente; ante rechazo terminal revierte estado y emite sgrai:sync-error	Verificado en useConnectivity.test.ts (26/26, 5 en -t "REPORTAR_LLEGADA") y offlineQueue.test.ts (15/15) en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:21	fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09)
CP-H42-PWA-11	Mapeo de hito LLEGADA_TERRENO desde GET /api/misiones/{id} y renderizado destacado en MisionBitacoraTimeline	Integración / UI (CA-4, CA-6)	Servicios / Componentes	Alta	Respuesta GET /api/misiones/{id} con hito LLEGADA_TERRENO en bitacoraTiempos	Hito { hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }	obtenerDetalleMision extrae fechaLlegada; MisionBitacoraTimeline destaca "Llegada a Terreno" con coordenadas y responsable	Verificado en misionesService.test.ts (65/65) y MisionDetalleShared.test.tsx (7/7) en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:39	08/12/2026 01:20	feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla
CP-H42-PWA-12	Protección perimetral en src/proxy.ts (redirección a /terreno/login sin cookie vs 200 OK con cookie en /cuadrilla/misiones/[id])	Seguridad / Perímetro	Sistema / HTTP	Alta	Servidor Next.js productivo compilado con npx next start -p 3003	GET /terreno/cuadrilla/misiones/70000000-...-0001 sin cookie vs con cookie sgrai_auth_token	307 Temporary Redirect hacia /terreno/login?returnUrl=... sin cookie; 200 OK con cookie	Verificado en vivo en Re-Test Final 08/12/2026 01:21 sobre localhost:3003: 307 sin cookie y 200 OK (text/html) con cookie	APROBADO	02/12/2026 20:43	08/12/2026 01:21	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
CP-H42-PWA-13	Compilación TypeScript (tsc --noEmit), empaquetado productivo Next.js (npm run build) y análisis ESLint (npm run lint)	Estática / Compilación	Sistema	Alta	Rama feature/H42-reporte-llegada-cuadrilla con dependencias instaladas	Comandos npx tsc --noEmit, npm run lint, npm run build	Exit code 0 en las tres herramientas, 0 errores/warnings ESLint y artefacto productivo generado	Re-Test Final 08/12/2026 01:20 - 01:21 exitoso: tsc exit 0, lint 0 warnings y npm run build exit 0 (8/8 estáticas, 9 rutas)	APROBADO	02/12/2026 20:40	08/12/2026 01:21	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
CP-H42-PWA-14	Verificación de diseño plano (0px), iconografía exclusiva lucide-react (0 emojis) y tipografía Noto Sans auto-alojada (next/font/local)	UI / Estándar Visual	Estática / CSS	Media	Código fuente en src/, layout.tsx, tokens.css, MisionDetailLayout.module.css y CuadrillaDetailPage.module.css	Búsqueda regex de emojis, next/font/google, border-radius y .dispatchActionsTitle	0 emojis en src/, 0 imports de next/font/google, esquinas rectas 0px y estilos compartidos íntegros	Verificado en Re-Test Final 08/12/2026: EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts, .dispatchActionsTitle restaurada	APROBADO	02/12/2026 20:40	08/12/2026 01:20	fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09)
CP-H42-PWA-15	Verificación de infraestructura PWA: headers de public/sw.js (Service-Worker-Allowed: /terreno) y manifest.webmanifest	Infraestructura PWA	Sistema / HTTP	Media	Servidor Next.js productivo compilado ejecutándose con npx next start -p 3003	GET /terreno/sw.js y GET /terreno/manifest.webmanifest	sw.js con Service-Worker-Allowed: /terreno y Cache-Control: no-cache; manifest válido en es-CL	Verificado en vivo en Re-Test Final 08/12/2026 01:21: 200 OK en /terreno/sw.js (Service-Worker-Allowed: /terreno) y /terreno/manifest.webmanifest (es-CL)	APROBADO	02/12/2026 20:43	08/12/2026 01:21	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
CP-H42-PWA-16	Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (AGENTS.md §5) y contratos alineados	Documentación	Documental	Media	Archivos docs/manuals/H42-reporte-llegada-cuadrilla.md, docs/api/contratos-terreno.md y matriz-pruebas-terreno.md	Revisión frente a AGENTS.md §5 y numeración/métricas de contratos y matriz QA	Manual completo sin conexión/GPS, contratos-terreno.md sin duplicados y matriz-pruebas-terreno.md alineada	Manual (65 líneas), contratos-terreno.md (2.1..2.6) y matriz-pruebas-terreno.md (78 / 542) verificados en Re-Test Final 08/12/2026	APROBADO	02/12/2026 20:38	08/12/2026 01:20	fix(terreno): corregir rollback offline de llegada y regresiones post-merge (BUG-H42-PWA-08/09)
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable (Re-Test Final `08/12/2026`)

### 5.1 Suite completa y subconjunto dirigido de HU-42 (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada (`08/12/2026 01:20`):

```text
 Test Files  78 passed (78)
      Tests  542 passed (542)
   Start at  01:20:02
   Duration  19.37s (transform 7.66s, setup 20.01s, collect 39.57s, tests 40.80s, environment 95.08s, prepare 11.73s)
```

*(Evolución entre ciclos: auditoría inicial `02/12/2026` `62`/`336`; primer Re-Test `05/12/2026` `73`/`485`; segundo Re-Test `07/12/2026` `78`/`538`; Re-Test Final `08/12/2026` `78`/`542`).*

Ejecutar los `5` archivos directamente vinculados con HU-42:

```bash
npx vitest run \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx" \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/services/__tests__/offlineQueue.test.ts \
  src/components/misiones/__tests__/MisionDetalleShared.test.tsx
```

Salida observada (`08/12/2026 01:20`):

```text
 ✓ src/services/__tests__/offlineQueue.test.ts (15 tests) 202ms
 ✓ src/services/__tests__/misionesService.test.ts (65 tests) 149ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (26 tests) 491ms
 ✓ src/components/misiones/__tests__/MisionDetalleShared.test.tsx (7 tests) 830ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (33 tests) 4501ms

 Test Files  5 passed (5)
      Tests  146 passed (146)
   Start at  01:20:06
   Duration  10.84s (transform 4.98s, setup 3.11s, collect 11.32s, tests 6.17s, environment 7.52s, prepare 1.45s)
```

### 5.2 Ejecución filtrada por nombre de bloque (`npm test -- -t "..."`)

```bash
npm test -- -t "Reporte de Llegada a Terreno"
npm test -- -t "reportarLlegadaCuadrilla"
npm test -- -t "validarPayloadLlegadaMision"
npm test -- -t "obtenerCoordenadasGps"
npm test -- -t "REPORTAR_LLEGADA"
```

Salidas observadas (`08/12/2026 01:20 - 01:21`):

- `-t "Reporte de Llegada a Terreno"`: `1 passed | 77 skipped (78)` test files, `8 passed | 534 skipped (542)` tests (`12.97s`).
- `-t "reportarLlegadaCuadrilla"`: `2 passed | 76 skipped (78)` test files, `11 passed | 531 skipped (542)` tests (`12.48s`).
- `-t "validarPayloadLlegadaMision"`: `1 passed | 77 skipped (78)` test files, `3 passed | 539 skipped (542)` tests (`12.66s`).
- `-t "obtenerCoordenadasGps"`: `1 passed | 77 skipped (78)` test files, `5 passed | 537 skipped (542)` tests (`12.07s`).
- `-t "REPORTAR_LLEGADA"`: `3 passed | 75 skipped (78)` test files, `5 passed | 537 skipped (542)` tests (`11.69s`).

### 5.3 Verificación de tipos TypeScript, ESLint y Build de producción

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Salidas observadas (`08/12/2026 01:20 - 01:21`):

- `npx tsc --noEmit`: exit code `0` (`0` errores).
- `npm run lint`: exit code `0` (`0` errores, `0` advertencias).
- `npm run build` (Next.js `16.3.4` Webpack): **APROBADO (exit code `0`)**, `✓ Compiled successfully in 8.9s`, `✓ Finished TypeScript in 8.7s`, `✓ Collecting page data using 11 workers in 879ms`, `✓ Generating static pages using 11 workers (8/8) in 1561ms`, `9` rutas generadas (`/`, `/_not-found`, `/cuadrilla/misiones`, `/cuadrilla/misiones/[id]`, `/login`, `/manifest.webmanifest`, `/patrulla/misiones`, `/patrulla/misiones/[id]`, `/perfil`).

### 5.4 Verificaciones estáticas y fusión Gitflow con `origin/develop`

```bash
rg -n "^(<<<<<<<|=======|>>>>>>>)" src docs public || echo "OK: sin marcadores conflicto"
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "as never" src/ --glob "!*__tests__*" --glob "!*.test.*" || echo "OK: 0 as never en produccion"
rg -n "DEV_PATRULLA_TOKEN|DEV_PATRULLA_USER_ID" src/ || echo "OK: sin tokens bypass"
rg -n "dispatchActionsTitle" src/
rg -n "^### 2\." docs/api/contratos-terreno.md
git merge-tree --write-tree HEAD origin/develop
```

Salidas observadas (`08/12/2026 01:19 - 01:20`):

- `OK: sin marcadores conflicto` (`BUG-H42-PWA-07`).
- `OK: sin Google Fonts`
- `OK: 0 as never en produccion`
- `OK: sin tokens bypass`
- Escaneo regex de emojis Unicode en `src/`: `EMOJI_CHECK_DONE hits=0`.
- `rg -n "dispatchActionsTitle" src/` -> presente en `src/components/misiones/MisionDetailLayout.module.css:189` y `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:438` (`BUG-H42-PWA-08` resuelto).
- `rg -n "^### 2\." docs/api/contratos-terreno.md` -> secuencia única `2.1`, `2.1.b`, `2.2`, `2.2.b`, `2.3`, `2.4`, `2.5`, `2.6` (`BUG-H42-PWA-08` resuelto).
- `git merge-tree --write-tree HEAD origin/develop` -> `0571ab69ebd490c080bc771fa61c5f974b969874` (`0` conflictos).

### 5.5 Verificación HTTP en vivo contra servidor compilado (`http://localhost:3003`) y contratos `sgrai-api`

Iniciar el servidor productivo compilado en puerto temporal `3003`:

```bash
npx next start -p 3003
```

1. **Acceso sin cookie a detalle de misión de cuadrilla (esperado `307 Temporary Redirect`):**

```bash
curl -i -s "http://localhost:3003/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001"
```

Respuesta HTTP real observada (`08/12/2026 01:21`):

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000001
Date: Tue, 08 Dec 2026 04:21:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

2. **Acceso autenticado con cookie `sgrai_auth_token` (esperado `200 OK`):**

```bash
curl -i -s \
  -H "Cookie: sgrai_auth_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEifQ.sig" \
  "http://localhost:3003/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001"
```

Respuesta HTTP real observada (`08/12/2026 01:21`):

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Tue, 08 Dec 2026 04:21:29 GMT
```

3. **Service Worker y Web App Manifest (`CP-H42-PWA-15`):**

```bash
curl -i -s "http://localhost:3003/terreno/sw.js"
curl -i -s "http://localhost:3003/terreno/manifest.webmanifest"
```

Respuestas HTTP reales observadas (`08/12/2026 01:21`):

```http
HTTP/1.1 200 OK
Content-Type: application/javascript; charset=utf-8
Service-Worker-Allowed: /terreno
Cache-Control: no-cache, no-store, must-revalidate
X-Content-Type-Options: nosniff
Content-Length: 2998
```

```json
{"name":"SGRAI — App Terreno","short_name":"SGRAI Terreno","description":"Aplicación de terreno (PWA) para Patrulla Verificadora y Delegado de Cuadrilla, Municipalidad de Valdivia.","id":"/terreno","start_url":"/terreno","scope":"/","display":"standalone","orientation":"portrait-primary","background_color":"#ECEFF3","theme_color":"#14505A","lang":"es-CL"}
```

4. **Comandos cURL de contrato para integración con `sgrai-api` (`http://localhost:4001`):**

```bash
# 1. Autenticación de Delegado de Cuadrilla (H59)
TOKEN=$(curl -s -X POST http://localhost:4001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"cuadrilla@valdivia.cl","password":"Password123!"}' | jq -r '.data.token // .token')

# 2. Caso negativo: petición sin token (esperado: 401 Unauthorized)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/llegada" \
  -H "Content-Type: application/json" \
  -d '{"latitud":-39.81422,"longitud":-73.24591}'

# 3. Caso negativo: coordenadas fuera de rango WGS84 (esperado: 400 Bad Request)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/llegada" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"latitud":-95,"longitud":-73.24591}'

# 4. Caso positivo: reporte de llegada a terreno con GPS válido (esperado: 201 Created)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/llegada" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"latitud":-39.81422,"longitud":-73.24591,"observaciones":"Equipo presente en el lugar."}'

# 5. Caso negativo / idempotencia: reintento sobre misión ya reportada o en estado COMPLETADA (esperado: 409 Conflict)
curl -i -s -X POST "http://localhost:4001/api/misiones/${MISION_ID}/llegada" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"latitud":-39.81422,"longitud":-73.24591}'
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (HU-42) | Responsabilidad Arquitectónica | Cobertura Verificada en `sgrai-pwa` | Estado | Referencia |
|---|---|---|---|---|
| **CA-1:** En la pantalla de misión activa de la PWA debe existir un botón destacado `'Llegada a Terreno'` | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `CuadrillaMisionesPage`) | Botón visible en `EN_CURSO` tras H40 (`CP-H42-PWA-01`, `CP-H42-PWA-02`); contraste `#24272B`/`#4FAE9B` (`5.61:1`), ancho completo y enlace `/cuadrilla/misiones/{id}` corregidos (`BUG-H42-PWA-03`, `BUG-H42-PWA-05`) | **Aprobado (PWA)** | `CP-H42-PWA-01` .. `03`, `BUG-H42-PWA-03`, `BUG-H42-PWA-05` |
| **CA-2:** Al presionar el botón, solicitar coordenadas GPS actuales mediante Geolocation API | `sgrai-pwa` (`misionesService.obtenerCoordenadasGps`) | Alta precisión, fallback en `TIMEOUT`, contingencia `size="md"` de `48px` (`BUG-H42-PWA-07`) y `5/5` pruebas unitarias GPS en verde (`BUG-H42-PWA-05`, `BUG-H42-PWA-06`) | **Aprobado (PWA)** | `CP-H42-PWA-05`, `CP-H42-PWA-06`, `BUG-H42-PWA-05`, `BUG-H42-PWA-06`, `BUG-H42-PWA-07` |
| **CA-3:** Invocar `POST /api/misiones/{id}/llegada` enviando las coordenadas capturadas | `sgrai-pwa` (`reportarLlegadaCuadrilla`, `useConnectivity`, `obtenerDetalleMision`) | Envío online (`201`), idempotencia `409`, `as never` eliminado (`BUG-H42-PWA-04`), sincronización offline `201` y reversión diferida completa con `sgrai:sync-error` (`BUG-H42-PWA-09`) aprobados | **Aprobado (PWA)** | `CP-H42-PWA-04`, `CP-H42-PWA-07`, `CP-H42-PWA-09`, `CP-H42-PWA-10`, `BUG-H42-PWA-09` |
| **CA-4:** Registrar hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, latitud, longitud y usuario | `sgrai-api` (persistencia DB) + `sgrai-pwa` (`obtenerDetalleMision`, `MisionBitacoraTimeline`) | Persistencia transaccional en PostgreSQL/PostGIS corresponde a `sgrai-api`; la PWA consume `201` y mapea `LLEGADA_TERRENO` en bitácora | **Aprobado (PWA)** | `CP-H42-PWA-04`, `CP-H42-PWA-11` |
| **CA-5:** Actualizar `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion` de miembros de cuadrilla | `sgrai-api` (transacción DB) + `sgrai-pwa` (lectura DTO `miembrosActualizados`) | Actualización de tabla `personal` ejecutada en `sgrai-api`; la PWA procesa `miembrosActualizados` desde la respuesta `201` | **Aprobado (PWA)** | `CP-H42-PWA-04` |
| **CA-6:** Emitir notificación WebSocket `mision:hito_registrado` impactando línea de tiempo del Encargado (H23) | `sgrai-api` (emisión) + `sgrai-web` (H23) + `sgrai-pwa` (sincronización local) | Emisión de `mision:hito_registrado` corresponde a `sgrai-api`/`sgrai-web`; `socketClient.ts` usa `window.location.origin` y `reconciliarMisiones()` cubre cuadrilla (`BUG-H42-PWA-06`) | **Aprobado (PWA)** | `CP-H42-PWA-11`, `BUG-H42-PWA-06` |
| **CA-7:** El endpoint debe requerir el permiso RBAC `misiones:terreno:ejecutar` | `sgrai-api` (RBAC backend) + `sgrai-pwa` (`CuadrillaMisionDetailPage`, `misionesService`, `useConnectivity`) | `CuadrillaDetailPage.test.tsx` cubre `permisoEjecutar: false`, rechazo `403` sin encolar y reversión diferida `403` con alerta `sgrai:sync-error` (`BUG-H42-PWA-09`) | **Aprobado (PWA)** | `CP-H42-PWA-08`, `CP-H42-PWA-10`, `CP-H42-PWA-12`, `BUG-H42-PWA-09` |
| **Calidad, Build de Producción, Merge CSS y Documentación (`AGENTS.md`)** | `sgrai-pwa` | `npm run build` (`exit 0`), `tsc`, `lint` (`0` warnings), `78` suites (`542` tests), HTTP `localhost:3003`, `.dispatchActionsTitle` restaurada y contratos/matriz/manual alineados (`BUG-H42-PWA-08`) | **Aprobado** | `CP-H42-PWA-12` .. `16`, `BUG-H42-PWA-07`, `BUG-H42-PWA-08` |
