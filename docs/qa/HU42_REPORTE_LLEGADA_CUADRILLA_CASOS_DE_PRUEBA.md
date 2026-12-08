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
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, ESLint 9, IndexedDB `idb` 8.0.2, `openapi-fetch` 0.17.0  
**Dictamen de Auditoría:** **OBSERVADO / NO APTO PARA INTEGRACIÓN EN `develop` (`BUG-H42-PWA-01` .. `07` `CORREGIDO`; `2` defectos nuevos detectados en Re-Test `ABIERTO`: `1` Alto `BUG-H42-PWA-09` y `1` Medio `BUG-H42-PWA-08`; `16` casos base `APROBADO` de `25` casos totales)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades establecida en la arquitectura del sistema SGRAI (`AGENTS.md §1`), la persistencia transaccional en PostgreSQL/PostGIS (inserción del hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, transición de estado y actualización de `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion`), la validación RBAC de servidor (`misiones:terreno:ejecutar` y verificación de delegado asignado) y la emisión WebSocket del evento `mision:hito_registrado` hacia la línea de tiempo vertical del Encargado (`sgrai-web`, H23) residen en el backend `sgrai-api`.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), el alcance verificado en la rama `feature/H42-reporte-llegada-cuadrilla` comprende:

- Visibilidad y control de acceso RBAC del botón **"Llegada a Terreno"** dentro de la tarjeta **"Confirmación de arribo"** en `/cuadrilla/misiones/[id]`, habilitado tras aceptar la asignación (H40, estado `EN_CURSO`), junto con la transición visual al panel **"En Trabajos de Terreno"** y despliegue de la hora de arribo.
- Integración con la **Geolocation API** (`obtenerCoordenadasGps`) con estrategia de alta precisión (`enableHighAccuracy: true`) y respaldo automático estándar ante `TIMEOUT` o `POSITION_UNAVAILABLE`, manejo de errores (`GeolocationError`) y botón de contingencia **"Registrar llegada con ubicación de la misión"** (`size="md"`, `min-height: 48px`).
- Invocación tipada al endpoint `POST /api/misiones/{id}/llegada` mediante `apiClient` (`openapi-fetch`) y tipos generados desde OpenAPI (`src/types/api-generated.d.ts`), validación de rangos WGS84 (`validarPayloadLlegadaMision`) y gestión de idempotencia ante respuestas `409 Conflict`.
- Operación **Offline-First** mediante almacenamiento optimista en IndexedDB (`idb`) y cola `outbox` (`REPORTAR_LLEGADA`), sincronización automática en `useConnectivity` y visualización del estado de cola en `ConnectionStatusBadge` y `MisionEstadoActivoCard`.
- Navegación desde alertas en tiempo real (`NuevaMisionBanner`, `NotificacionesTerrenoContext`), diseño plano institucional (`Flat UI`, esquinas rectas `0px`, tipografía Noto Sans auto-alojada, iconografía `lucide-react` sin emojis, objetivos táctiles `>= 48px`), suite automatizada Vitest y documentación en `docs/`.

---

## 1. Resumen Ejecutivo

Durante la auditoría inicial (`02/12/2026`) se detectaron `6` defectos (`BUG-H42-PWA-01` .. `BUG-H42-PWA-06`), todos verificados como `CORREGIDO` en el primer ciclo Re-Test (`05/12/2026`), donde surgió la regresión de compilación `BUG-H42-PWA-07` por marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css`.

Tras los commits `fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)` y `merge: integrar origin/develop en feature/H42-reporte-llegada-cuadrilla resolviendo conflictos`, se ejecutó el **segundo ciclo de Re-Test el `07/12/2026 13:07 - 13:09 -03:00`**, confirmando la **resolución completa de `BUG-H42-PWA-07`** y aprobando la compilación productiva (`npm run build`, exit `0`), la suite completa Vitest (`78` archivos / `538` pruebas aprobadas, `100%`), el subconjunto dirigido HU-42 (`5` archivos / `142` pruebas), ESLint (`0` advertencias), TypeScript (`0` errores) y las pruebas HTTP en vivo sobre `http://localhost:3003` (`CP-H42-PWA-12`, `CP-H42-PWA-13` y `CP-H42-PWA-15` promovidos a `APROBADO`).

Sin embargo, la auditoría forense posterior a la nueva fusión con `origin/develop` identificó **2 defectos vigentes** (**`1` Alto y `1` Medio**) que deben corregirse antes de integrar en `develop`:

1. **Reversión incompleta de llegada offline ante rechazo diferido `403`/`409`/`400`/`422` (`BUG-H42-PWA-09`, Severidad Alta):** Cuando una acción `REPORTAR_LLEGADA` encolada sin red es rechazada terminalmente al reconectar, `useConnectivity.ts:990-1003` solo limpia `sincronizacionPendiente: false` sin limpiar `fechaLlegada` ni `datosAdicionales.hitoLlegada`, sin remover la acción del `outbox` antes de `obtenerDetalleMision()` y sin emitir `sgrai:sync-error`. A su vez, `obtenerReferenciasOutboxPendientes()` (`misionesService.ts:589-599`) omite `REPORTAR_LLEGADA` y `obtenerDetalleMision()` (`misionesService.ts:1194, 1317-1319`) conserva `previaLocal.fechaLlegada` y `datosPrevios.hitoLlegada` mientras el servidor mantenga `d.estado === 'EN_CURSO'`, dejando la vista bloqueada permanentemente en **"En Trabajos de Terreno"** sin cobertura de reversión en `useConnectivity.test.ts`.
2. **Regresión CSS compartida hacia Patrulla Verificadora y duplicación en `contratos-terreno.md` tras merge (`BUG-H42-PWA-08`, Severidad Media):** Durante la resolución de conflictos en `merge: integrar origin/develop en feature/H42-reporte-llegada-cuadrilla resolviendo conflictos`, se eliminó la clase `.dispatchActionsTitle` de `src/components/misiones/MisionDetailLayout.module.css` (presente en `origin/develop` y consumida activamente por `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:438`), dejando `styles.dispatchActionsTitle` en `undefined` en tiempo de ejecución. Además, `docs/api/contratos-terreno.md` conservó duplicada la sección de rechazo motivado (`### 2.2` y `### 2.5`) y dos numeraciones repetidas `### 2.4`.

| Indicador / Verificación | Primer Re-Test (`05/12/2026`) | Segundo Re-Test (`07/12/2026 13:09`) | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-42 PWA) | `23` casos (`1` `ABIERTO`, `6` `CORREGIDO`, `13` `APROBADO`, `1` `FALLIDO`, `2` `BLOQUEADO`) | **`25` casos (`2` `ABIERTO`, `7` `CORREGIDO`, `16` `APROBADO`)** | `BUG-H42-PWA-07` y `CP-H42-PWA-12`/`13`/`15` aprobados; registrados `BUG-H42-PWA-08` y `BUG-H42-PWA-09` |
| Defectos abiertos por severidad | `1` Crítico, `0` Altos, `0` Medios | **`0` Críticos, `1` Alto, `1` Medio** | Cerrado `BUG-H42-PWA-07`; pendientes `BUG-H42-PWA-09` (rollback `REPORTAR_LLEGADA`) y `BUG-H42-PWA-08` (CSS Patrulla / contrato) |
| Suite automatizada completa (`npm test -- --run`) | `73` archivos / `485` tests (`13.18s`) | **`78` archivos / `538` tests (`16.55s`)** | `100%` aprobada (`538 passed`) tras integrar `origin/develop` (`feature/h40` y previos) |
| Subconjunto dirigido HU-42 (`npx vitest run` 5 archivos) | `5` archivos / `127` tests (`4.61s`) | **`5` archivos / `142` tests (`5.39s`)** | `CuadrillaDetailPage` (`32`), `misionesService` (`64`), `useConnectivity` (`24`), `offlineQueue` (`15`), `MisionDetalleShared` (`7`) |
| Ejecución filtrada `-t "Reporte de Llegada a Terreno"` | `1` archivo (`7` passed / `478` skipped) | **`1` archivo (`7` passed / `531` skipped, `13.37s`)** | Sin regresión funcional en el flujo de tarjeta de arribo |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | **APROBADO** (`0` errores, `0` advertencias) | Cumple `no-restricted-imports` (`next/font/google` bloqueado) |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, exit `0`) | **APROBADO** (`0` errores, exit `0`) | `0` aserciones `as never` en archivos de producción |
| Build de producción (`npm run build`) | **FALLIDO** (`exit 1`, `PostCSSSyntaxError`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | Next.js `16.3.4` Webpack (`4.1s`, TS `5.1s`, `0` marcadores conflicto) |
| Verificación estática de conflictos, emojis y fuentes | **OBSERVADO** (marcadores en `MisionDetailLayout.module.css`) | **APROBADO** (`0` conflictos, `hits=0` emojis, Noto Sans local) | Queda pendiente restaurar `.dispatchActionsTitle` eliminada en `MisionDetailLayout.module.css` |
| Verificación HTTP en vivo (`next start -p 3003`) | **BLOQUEADO** (pendiente build exitoso) | **APROBADO** (`307`/`200` y assets PWA `200 OK`) | `307` sin cookie a `/terreno/login`; `200 OK` con cookie; `Service-Worker-Allowed: /terreno` |

---

## 2. Registro Técnico de Defectos

### `BUG-H42-PWA-09` — Reversión incompleta de `REPORTAR_LLEGADA` ante rechazo diferido `403`/`409`/`400`/`422`, ausencia de `sgrai:sync-error` y omisión en `obtenerReferenciasOutboxPendientes`
- **Severidad:** **Alta** (Consistencia Offline-First / Integridad de Estado en IndexedDB)
- **Estado:** **ABIERTO** *(Detectado en Re-Test `07/12/2026`)*
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts` (`L958–1006`)
  - `src/services/misionesService.ts` (`L588–600`, `L1194`, `L1238`, `L1317–1320`)
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (`L120–132`, `L1216–1226`)
  - `src/hooks/__tests__/useConnectivity.test.ts` (`L693–748`)
- **Descripción técnica:**
  1. **Persistencia residual tras rechazo terminal diferido en `useConnectivity.ts:990-1003`:** Cuando `REPORTAR_LLEGADA` se encola sin conexión (`reportarLlegadaCuadrilla` graba `estado: 'EN_CURSO'`, `fechaLlegada: ahoraOffline`, `datosAdicionales.hitoLlegada: 'Llegada a terreno reportada (Pendiente de sincronizar)'` y `sincronizacionPendiente: true`) y al reconectar recibe un rechazo terminal `403 Forbidden`, `400`, `422` o `409 Conflict` incompatible, la rama `else if (esConflictoTerminal || esErrorIrrecuperable)` de `useConnectivity.ts:990-1003` únicamente asigna `sincronizacionPendiente: false` sin limpiar `fechaLlegada: null` ni eliminar `datosAdicionales.hitoLlegada`, sin invocar `eliminarAccionOutbox(accion.id)` antes de reconciliar y sin emitir `sgrai:sync-error` (a diferencia de `RECHAZAR_MISION`, `CERRAR_FAENA` y `REPORTAR_CIERRE_RECUPERACION`).
  2. **Re-hidratación del arribo fantasma en `obtenerDetalleMision` (`misionesService.ts:1194, 1238, 1317-1319`):** Al ejecutarse `obtenerDetalleMision(misionId)` luego de un rechazo `403`/`400`/`422` mientras la misión continúa `EN_CURSO` en el servidor (sin `hitoLlegadaRemoto`), `datosBaseMision` esparce `...datosPrevios` conservando `hitoLlegada` local y `fechaLlegadaResuelta` preserva `previaLocal?.fechaLlegada` por cumplirse `d.estado === 'EN_CURSO'`. En consecuencia, `CuadrillaMisionDetailPage.tsx:1216` evalúa `tieneLlegadaRegistrada = true`, manteniendo oculto el botón **"Llegada a Terreno"** y congelada la vista en **"En Trabajos de Terreno"** sin notificar error al delegado.
  3. **`REPORTAR_LLEGADA` omitido en `obtenerReferenciasOutboxPendientes()` (`misionesService.ts:589-599`) y cobertura faltante:** El listado de tipos en `obtenerReferenciasOutboxPendientes()` no contempla `'REPORTAR_LLEGADA'`, y `useConnectivity.test.ts:693-748` cubre únicamente el caso positivo `201 Created` para `REPORTAR_LLEGADA`.
- **Pasos para reproducir:**
  1. Con `navigator.onLine = false` sobre una misión `EN_CURSO` sin arribo previo, pulsar **"Llegada a Terreno"**.
  2. Al restablecer conexión, simular respuesta HTTP `403` o `409` incompatible (`COMPLETADA` o conflicto de estado) en `POST /api/misiones/{id}/llegada` durante `useConnectivity.sincronizar()` seguido de `GET /api/misiones/{id}` en `EN_CURSO` sin `LLEGADA_TERRENO`.
  3. Verificar en IndexedDB que `fechaLlegada` y `datosAdicionales.hitoLlegada` permanecen guardados en la misión y que no se emitió `sgrai:sync-error`.
- **Comportamiento esperado:**
  Ante `esConflictoTerminal || esErrorIrrecuperable` en `REPORTAR_LLEGADA`, restaurar `fechaLlegada: null`, eliminar `datosAdicionales.hitoLlegada`, fijar `sincronizacionPendiente: false`, remover la acción del `outbox` antes de invocar `obtenerDetalleMision(misionId)`, emitir `sgrai:sync-error` (reflejado como alerta/toast en `CuadrillaMisionDetailPage`), agregar `'REPORTAR_LLEGADA'` en `obtenerReferenciasOutboxPendientes()` y cubrir reversión `403`/`409` e idempotencia `409` en `useConnectivity.test.ts`.

---

### `BUG-H42-PWA-08` — Eliminación accidental de `.dispatchActionsTitle` en `MisionDetailLayout.module.css` (regresión sobre Patrulla) y duplicación de secciones en `contratos-terreno.md`
- **Severidad:** **Media** (Regresión de Integración CSS / Contrato Documental)
- **Estado:** **ABIERTO** *(Detectado en Re-Test `07/12/2026`)*
- **Archivos afectados:**
  - `src/components/misiones/MisionDetailLayout.module.css` (líneas `189–201`)
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (`L438`, consumidor activo)
  - `docs/api/contratos-terreno.md` (`L215–273`, `L366`, `L408`, `L444–524`)
- **Descripción técnica:**
  1. **Regresión CSS en componente compartido de Patrulla Verificadora:** En `origin/develop`, `MisionDetailLayout.module.css` definía `.dispatchActionsTitle` (`font-size: 1rem; font-weight: 800; color: var(--color-text-dark); margin: 0;`) consumida por `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:438` (`<h2 className={styles.dispatchActionsTitle}>`). Durante la resolución de conflictos de `merge: integrar origin/develop en feature/H42-reporte-llegada-cuadrilla resolviendo conflictos`, dicha regla CSS fue suprimida, haciendo que `styles.dispatchActionsTitle` evalúe a `undefined` en runtime y pierda su tipografía y márgenes institucionales.
  2. **Duplicación documental tras merge en `docs/api/contratos-terreno.md`:** La misma fusión conservó dos subsecciones para el mismo endpoint `POST /api/misiones/{id}/rechazar` (`### 2.2 Rechazo Motivado de Misión por Patrulla Verificadora o Cuadrilla (H41, H69)` en `L215` y `### 2.5 Rechazo Motivado de Misión en Terreno (H41, H69)` en `L444`) y dejó dos encabezados repetidos con numeración `### 2.4` (`L366` para H38 y `L408` para H39/H86).
- **Pasos para reproducir:**
  1. Ejecutar `rg -n "dispatchActionsTitle" src/` y verificar que `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:438` lo referencia mientras `src/components/misiones/MisionDetailLayout.module.css` carece de la clase.
  2. Ejecutar `rg -n "^### 2\." docs/api/contratos-terreno.md` y observar la duplicidad de `2.4` y de la sección H41/H69 (`2.2` / `2.5`).
- **Comportamiento esperado:**
  Restaurar `.dispatchActionsTitle` en `src/components/misiones/MisionDetailLayout.module.css` manteniendo compatibilidad completa con `origin/develop` y consolidar una única subsección y numeración correlativa sin duplicados en `docs/api/contratos-terreno.md` conservando íntegro el bloque `2.2.b Reporte de Llegada a Terreno por Delegado de Cuadrilla (H42)`.

---

### `BUG-H42-PWA-07` — Marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css` rompen `npm run build`
- **Severidad:** **Crítica** (Regresión de Merge / Compilación de Producción / Bloqueante CI-CD)
- **Estado:** **CORREGIDO** *(Detectado en Re-Test `05/12/2026`; verificado en segundo Re-Test `07/12/2026 13:08 -03:00`)*
- **Archivos afectados:** `src/components/misiones/MisionDetailLayout.module.css`, `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (`L590`)
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  1. Los `6` bloques con marcadores `<<<<<<<`, `=======`, `>>>>>>>` en `MisionDetailLayout.module.css` fueron resueltos (`rg -n "^(<<<<<<<|=======|>>>>>>>)" src docs public` retorna `OK: sin marcadores conflicto`).
  2. El botón de contingencia en `CuadrillaDetailPage` (`page.tsx:590`) adoptó `size="md"` (`min-height: 48px` en `Button.module.css`), quedando coherente con `.contingencyButton`.
  3. `npm run build` (`next build --webpack`) finalizó con código de salida `0` (`✓ Compiled successfully in 4.1s`, `✓ Generating static pages using 11 workers (8/8) in 797ms`, `9` rutas generadas). *(La omisión residual de `.dispatchActionsTitle` tras el merge posterior contra `origin/develop` quedó registrada de forma separada en `BUG-H42-PWA-08`).*

---

### `BUG-H42-PWA-01` — Regresión de estado terminal `COMPLETADA` en `409 Conflict`, sobrescritura de `fechaInicio` en `201 Created` y encolamiento indebido ante `422` en `reportarLlegadaCuadrilla`
- **Severidad:** **Alta** (Integridad de Estados ICS / Precisión de Tiempos de Respuesta / Manejo de Errores)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`; sin regresiones en Re-Test `07/12/2026 13:08`)*
- **Archivo afectado:** `src/services/misionesService.ts` (`L1824`, `L1847–1862`, `L1884–1899`)
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  Se mantiene lista positiva en `409` (`/llegada.*ya fue reportada|ya fue reportada previamente/i`), preservación de `misionBase.fechaInicio` en `201` y rechazo sin encolar ante `422`. `src/services/__tests__/misionesService.test.ts` aprueba `64/64` pruebas (`0` regresiones).

---

### `BUG-H42-PWA-02` — Pérdida de bandera `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity`
- **Severidad:** **Alta** (Consistencia Offline-First / Integridad de Caché IndexedDB)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`; sin regresiones en Re-Test `07/12/2026 13:08`)*
- **Archivos afectados:** `src/services/misionesService.ts` (`L775–777`, `L867–878`, `L1354`), `src/hooks/useConnectivity.ts` (`L1008–1058`)
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  `obtenerDetalleMision` preserva `sincronizacionPendiente` mediante `tieneLlegadaLocalPendiente` mientras no exista hito remoto, `sincronizarMisiones` limpia la bandera ante estados terminales y `useConnectivity.ts` conserva un único bloque `RECHAZAR_MISION`. *(La reversión incompleta específica de `REPORTAR_LLEGADA` rechazada quedó formalizada por separado en `BUG-H42-PWA-09`).*

---

### `BUG-H42-PWA-03` — Error `HTTP 404` por doble prefijo `/terreno/terreno/` al navegar desde `NuevaMisionBanner` en la bandeja de Cuadrilla
- **Severidad:** **Alta** (Funcional / Navegación Crítica hacia Flujo H40/H42)
- **Estado:** **CORREGIDO** *(Verificado en Re-Test `05/12/2026` y `07/12/2026 13:08`)*
- **Archivo afectado:** `src/app/(terreno)/cuadrilla/misiones/page.tsx` (`L167`)
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  `CuadrillaMisionesPage` alineado con `origin/develop` utilizando `urlDetalle={`/cuadrilla/misiones/${ultimaMisionAsignada.misionId}`}`; pruebas de componente en verde.

---

### `BUG-H42-PWA-04` — Aserción evasiva `as never` en llamada OpenAPI y desalineación documental del contrato H42 en `docs/`
- **Severidad:** **Media** (Contrato OpenAPI / Tipado Estricto / Documentación Técnica y QA)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026`; verificado en Re-Test `07/12/2026 13:07`)*
- **Archivos afectados:** `src/services/misionesService.ts`, `docs/api/contratos-terreno.md`, `docs/qa/matrices/matriz-pruebas-terreno.md`
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  `0` aserciones `as never` en archivos de producción (`tsc --noEmit` exit `0`) y métricas de `matriz-pruebas-terreno.md` actualizadas (`78` suites, `538` pruebas).

---

### `BUG-H42-PWA-05` — Bajo contraste cromático en botón `"Llegada a Terreno"`, altura táctil insuficiente en botón de contingencia y asimetría de layout
- **Severidad:** **Media** (Accesibilidad WCAG AA / Ergonomía de Terreno `AGENTS.md §2`)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026` y `07/12/2026 13:07`)*
- **Archivos afectados:** `src/app/(terreno)/cuadrilla/misiones/[id]/CuadrillaDetailPage.module.css` (`L28–34`, `L52–55`), `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (`L590`), `src/app/(terreno)/layout.tsx`
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  Contraste `#24272B`/`#4FAE9B` (`5.61:1`), `size="md"` + `min-height: 48px` en contingencia y ruta incluida en `RUTAS_ANCHO_COMPLETO`.

---

### `BUG-H42-PWA-06` — Cobertura insuficiente de pruebas automatizadas para Geolocation API, RBAC/offline H42 y brecha en fallback de `socketClient.ts` / reconciliación de Cuadrilla
- **Severidad:** **Media** (Aseguramiento de Calidad / Cobertura de Pruebas / Tiempo Real)
- **Estado:** **CORREGIDO** *(Verificado `05/12/2026` y `07/12/2026 13:08`)*
- **Archivos afectados:** `src/services/__tests__/misionesService.test.ts`, `src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx`, `src/lib/socket/socketClient.ts`, `src/context/NotificacionesTerrenoContext.tsx`
- **Evidencia de Resolución (Re-Test `07/12/2026`):**
  `5` pruebas `obtenerCoordenadasGps` (`12.66s` `-t "obtenerCoordenadasGps"`), `32/32` pruebas en `CuadrillaDetailPage.test.tsx` (`7` en `-t "Reporte de Llegada a Terreno"`), fallback `window.location.origin` en `socketClient.ts` y reconciliación de cuadrilla vigentes tras fusión con `origin/develop`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H42-PWA-09` | Reversión incompleta de `REPORTAR_LLEGADA` ante rechazo diferido `403`/`409`/`400`/`422`, ausencia de `sgrai:sync-error` y omisión en `obtenerReferenciasOutboxPendientes` | Offline-First / Manejo de Errores | Hooks / Servicios | Alta | Misión `EN_CURSO` sin arribo remoto con `REPORTAR_LLEGADA` pendiente en `outbox` y `fechaLlegada`/`hitoLlegada` locales | Respuesta HTTP `403` o `409` incompatible al drenar `outbox` seguida de `obtenerDetalleMision(misionId)` | Limpia `fechaLlegada: null` y `datosAdicionales.hitoLlegada`, elimina acción del `outbox` antes de reconciliar, emite `sgrai:sync-error` e incluye `REPORTAR_LLEGADA` en `obtenerReferenciasOutboxPendientes` | `useConnectivity.ts:990-1003` mantiene `fechaLlegada`/`hitoLlegada` sin emitir `sgrai:sync-error`, `obtenerDetalleMision` re-hidrata el arribo en `EN_CURSO` y `useConnectivity.test.ts` omite pruebas `403`/`409` para `REPORTAR_LLEGADA` | ABIERTO | 07/12/2026 13:07 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-08` | Eliminación accidental de `.dispatchActionsTitle` en `MisionDetailLayout.module.css` (regresión Patrulla) y duplicación en `contratos-terreno.md` | Regresión Merge / Contrato Documental | Estática / CSS / Docs | Media | Rama `feature/H42-reporte-llegada-cuadrilla` tras integrar `origin/develop` | `rg -n dispatchActionsTitle src/` y `rg -n "^### 2\." docs/api/contratos-terreno.md` | Conservar `.dispatchActionsTitle` para `patrulla/misiones/[id]/page.tsx:438` y mantener numeración única sin duplicar H41/H69 en `contratos-terreno.md` | `.dispatchActionsTitle` ausente en `MisionDetailLayout.module.css` (`undefined` en Patrulla `L438`); `contratos-terreno.md` duplica H41/H69 (`2.2` y `2.5`) y numera `2.4` dos veces | ABIERTO | 07/12/2026 13:08 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-07` | Marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css` rompen `npm run build` | Build / Regresión Merge | Sistema / CSS | Crítica | Rama `feature/H42-reporte-llegada-cuadrilla` tras integrar `origin/develop` | Archivo `src/components/misiones/MisionDetailLayout.module.css` (`L160–543`) y `npm run build` | Hoja CSS válida libre de marcadores Git y build productivo exitoso (`exit 0`) | Resueltos los `6` bloques de conflicto en `MisionDetailLayout.module.css`, ajustado `size="md"` en contingencia y `npm run build` completado con `exit 0` (`9` rutas) | CORREGIDO | 05/12/2026 20:40 | 07/12/2026 13:08 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `BUG-H42-PWA-01` | Regresión de estado terminal `COMPLETADA` en `409`, sobrescritura de `fechaInicio` en `201` y encolamiento indebido en `422` en `reportarLlegadaCuadrilla` | Funcional / Regla ICS | Servicios | Alta | Misión aceptada (`fechaInicio` previa) o en estado terminal `COMPLETADA`; respuestas HTTP `201`, `409` y `422` | `POST /api/misiones/{id}/llegada` con `409 ("...estado COMPLETADA")`, `201 (registradoEn)` o `422` | `409` terminal lanza `MisionServiceError(409)` sin pasar a `EN_CURSO`; `201` conserva `misionBase.fechaInicio`; `422` lanza error sin encolar | Verificado vigente tras fusión en Re-Test `07/12/2026`: `misionesService.test.ts` (`64/64`) mantiene lista positiva `409`, `fechaInicio` y rechazo `422` | CORREGIDO | 02/12/2026 20:40 | 07/12/2026 13:08 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-02` | Pérdida de `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity` | Offline-First / Persistencia | Servicios / Hooks | Alta | Misión `EN_CURSO` con `REPORTAR_LLEGADA` pendiente en `outbox` y `sincronizacionPendiente: true` | `GET /api/misiones/{id}` (`estado: EN_CURSO` sin hito `LLEGADA_TERRENO`); drenado `RECHAZAR_MISION` con `403`/`409` | `obtenerDetalleMision` preserva `sincronizacionPendiente: true` hasta sincronizar llegada; `useConnectivity` sin bloque duplicado | Verificado vigente en Re-Test `07/12/2026`: `misionesService.ts` conserva `sincronizacionPendiente` y `useConnectivity.ts` mantiene un solo bloque `RECHAZAR_MISION` (`24/24`) | CORREGIDO | 02/12/2026 20:40 | 07/12/2026 13:08 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-03` | Error HTTP `404` por doble prefijo `/terreno/terreno/` en `NuevaMisionBanner` desde bandeja `/cuadrilla/misiones` | Funcional / Navegación | Integración / Componentes | Alta | `next.config.ts` con `basePath: "/terreno"` y alerta `mision:asignada` en `CuadrillaMisionesPage` | `urlDetalle` en `CuadrillaMisionesPage.tsx:167` y `CuadrillaMisionesPage.test.tsx` | `urlDetalle` debe ser ruta relativa `/cuadrilla/misiones/{id}` para evitar doble prefijo `basePath` | Verificado vigente en Re-Test `07/12/2026`: `CuadrillaMisionesPage.tsx` usa ruta relativa `/cuadrilla/misiones/{id}` sin regresión tras merge | CORREGIDO | 02/12/2026 20:43 | 07/12/2026 13:08 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-04` | Uso de `as never` en `apiClient.POST('/api/misiones/{id}/llegada')` y desalineación de contrato/métricas en `docs/` | Contrato OpenAPI / Documental | Estática / Documentación | Media | Archivo `src/services/misionesService.ts`, `api-generated.d.ts`, `contratos-terreno.md` y `matriz-pruebas-terreno.md` | `rg -n "as never" src/` y revisión de `contratos-terreno.md` / `matriz-pruebas-terreno.md` | Tipado estricto sin `as never`; documentación refleja `{ latitud, longitud, observaciones? }` y métricas reales | Verificado vigente en Re-Test `07/12/2026`: `0` `as never` en producción (`tsc` `0`), contrato `2.2.b` presente y matriz QA en `78` / `538` | CORREGIDO | 02/12/2026 20:41 | 07/12/2026 13:07 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-05` | Bajo contraste (`2.67:1`) en `.arrivalButton`, botón de contingencia `< 48px` (`44px`) y exclusión de ancho completo en `TerrenoLayout` | UI / Accesibilidad / Ergonomía | Estática / CSS | Media | Hojas CSS `CuadrillaDetailPage.module.css`, `Button.module.css` y `src/app/(terreno)/layout.tsx` | `.arrivalButton` (`L28–34`), `size="md"` + `.contingencyButton` (`L52–55`) y `RUTAS_ANCHO_COMPLETO` | Contraste >= `4.5:1` (WCAG AA), botones de acción >= `48px` y layout homologado entre patrulla y cuadrilla | Verificado vigente en Re-Test `07/12/2026`: contraste `#24272B`/`#4FAE9B` (`5.61:1`), `size="md"` (`min-height: 48px`) y ancho completo activos | CORREGIDO | 02/12/2026 20:41 | 07/12/2026 13:07 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `BUG-H42-PWA-06` | Cobertura ausente de `obtenerCoordenadasGps`, RBAC/offline H42 en `CuadrillaDetailPage.test.tsx` y fallback `localhost:3001` en `socketClient.ts` | Cobertura / Tiempo Real | Unitaria / Integración | Media | Suites `misionesService.test.ts`, `CuadrillaDetailPage.test.tsx`, `socketClient.ts` y `NotificacionesTerrenoContext.tsx` | Bloques `obtenerCoordenadasGps`, H42 UI, `socketClient.ts` y `reconciliarMisiones()` | Cobertura explícita de éxito/errores GPS, RBAC/offline/errores H42 en UI, origen dinámico en socket y reconciliación cuadrilla | Verificado vigente en Re-Test `07/12/2026`: `5/5` tests GPS, `7/7` en `-t "Reporte de Llegada a Terreno"`, `socketClient.ts` y reconciliación cuadrilla aprobados | CORREGIDO | 02/12/2026 20:42 | 07/12/2026 13:08 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `CP-H42-PWA-01` | Prioridad de flujo H40 sobre H42: ocultar `"Llegada a Terreno"` mientras la misión está `DESPACHADA` y mostrar `"Aceptar Asignación"` | Funcional / UI (CA-1) | Componentes | Alta | Usuario `DELEGADO_CUADRILLA` con permiso `misiones:terreno:ejecutar`, `unidadActiva: true` y misión `DESPACHADA` | `CuadrillaMisionDetailPage` renderizada con `mockMisionDespachada` (`estado: 'DESPACHADA'`) | Se muestra `"Aceptar Asignación"` y `"Rechazar Misión"`; el botón `"Llegada a Terreno"` permanece oculto hasta aceptar | Verificado en Re-Test `07/12/2026` en `CuadrillaDetailPage.test.tsx` (`32/32` passed) | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts |
| `CP-H42-PWA-02` | Habilitación del botón destacado `"Llegada a Terreno"` tras aceptar la asignación (estado `EN_CURSO` sin arribo previo) | Funcional / UI (CA-1) | Componentes | Crítica | Misión en estado `EN_CURSO` sin `fechaLlegada` ni `datosAdicionales.hitoLlegada`, `unidadActiva: true` y permiso `misiones:terreno:ejecutar` | `mockMisionEnCursoSinLlegada` (`estado: 'EN_CURSO'`, `fechaLlegada: null`) | Renderiza tarjeta `"Confirmación de arribo"` con botón destacado `"Llegada a Terreno"` | Verificado en Re-Test `07/12/2026` en `CuadrillaDetailPage.test.tsx` (`32/32` passed) | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-03` | Ocultamiento de `"Llegada a Terreno"` y modo `"Solo lectura"` en misiones `COMPLETADA`, `RECHAZADA` o con cuadrilla desactivada | Seguridad / Regla Negocio | Componentes | Alta | Misión en estado `COMPLETADA` o unidad desactivada (`unidadActiva: false`) | `mockMisionCompletada` (`estado: 'COMPLETADA'`) | No renderiza `"Llegada a Terreno"` y muestra aviso `"Solo lectura"` | Verificado en Re-Test `07/12/2026` en `CuadrillaDetailPage.test.tsx` (`32/32` passed) | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-04` | Invocación online a `POST /api/misiones/{id}/llegada` con respuesta `201 Created`, toast y transición a `"En Trabajos de Terreno"` | Funcional / Integración (CA-2, CA-3) | Servicios / Componentes | Crítica | `navigator.onLine = true`, misión `EN_CURSO` y coordenadas válidas `{ latitud: -39.81422, longitud: -73.24591 }` | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y clic en `"Llegada a Terreno"` | Envía `POST` a `/api/misiones/{id}/llegada`, persiste `estado: 'EN_CURSO'` y `fechaLlegada`, emite toast `"Llegada registrada"` y muestra `"En Trabajos de Terreno"` | `misionesService.test.ts` (`64/64`) y `CuadrillaDetailPage.test.tsx` (`32/32`) aprueban flujo online en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-05` | Validación estricta de rangos WGS84 (`[-90, 90]` / `[-180, 180]`) y sanitización de `observaciones` en `validarPayloadLlegadaMision` | Validación / Negativa | Unitaria | Alta | Función `validarPayloadLlegadaMision` importada desde `src/services/misionesService.ts` | Válido `{ latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }`; inválidos `latitud: -95`, `longitud: 200` | Acepta coordenadas válidas recortando `observaciones`; lanza `MisionServiceError(400)` ante latitud/longitud fuera de rango | `misionesService.test.ts` aprueba `3/3` pruebas en `-t "validarPayloadLlegadaMision"` en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-06` | Manejo de error `GeolocationError` (permiso denegado / timeout / indisponibilidad) y flujo de contingencia con ubicación georreferenciada de la misión | Hardware / Resiliencia (CA-2) | Componentes / Servicios | Alta | Misión `EN_CURSO` con `coordenadas: { lat: -39.81422, lng: -73.24591 }` y fallo GPS (`PERMISO_DENEGADO`) | Mocks de `navigator.geolocation.getCurrentPosition` y clic en botón de contingencia | Muestra alerta `role="alert"`, ejecuta fallback en timeout y habilita `"Registrar llegada con ubicación de la misión"` | Verificado en `CuadrillaDetailPage.test.tsx` (`32/32`) y `5/5` pruebas `obtenerCoordenadasGps` en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42) |
| `CP-H42-PWA-07` | Manejo idempotente de `409 Conflict` cuando la llegada ya había sido reportada previamente en el servidor | Concurrencia / Idempotencia | Servicios | Alta | Misión reportada doblemente; API responde `409` con `"La llegada a terreno ya fue reportada"` | `response: { status: 409 }`, `error: { message: 'La llegada a terreno ya fue reportada' }` | Retorna `yaReportadaPreviamente: true`, `enColaOffline: false`, estado `EN_CURSO` y persiste localmente sin error bloqueante | Verificado en `misionesService.test.ts` (`64/64` passed) en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-08` | Rechazo explícito ante `403 Forbidden` sin encolar mutación en `outbox` | Seguridad / RBAC (CA-7) | Servicios / Componentes | Crítica | Usuario sin permiso `misiones:terreno:ejecutar` o no delegado de la cuadrilla; API responde `403` | `response: { status: 403 }`, `error: { message: 'No es el delegado asignado' }` y renderizado sin permiso | Lanza `MisionServiceError(403)` sin guardar estado optimista ni encolar `REPORTAR_LLEGADA`; oculta botón en UI | Verificado en `misionesService.test.ts` y `CuadrillaDetailPage.test.tsx` (`permisoEjecutar: false`) en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-09` | Persistencia optimista en IndexedDB y encolamiento `REPORTAR_LLEGADA` en `outbox` sin cobertura celular (`navigator.onLine === false`) | Offline-First / Persistencia | Servicios / Componentes | Crítica | Dispositivo sin señal (`navigator.onLine = false`) y coordenadas capturadas | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y flujo offline UI con `onLine = false` | Guarda localmente `estado: 'EN_CURSO'`, `sincronizacionPendiente: true` y encola `{ tipo: 'REPORTAR_LLEGADA', metodo: 'POST' }` | Verificado en `misionesService.test.ts` y `CuadrillaDetailPage.test.tsx` en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-10` | Drenado automático exitoso (`201`) de acción `REPORTAR_LLEGADA` desde `outbox` al reconectar, limpiando `sincronizacionPendiente` | Offline-First / Sincronización | Hooks / IndexedDB | Crítica | Acción `REPORTAR_LLEGADA` en `outbox` y misión local con `sincronizacionPendiente: true` | `POST /api/misiones/mis-cuad-42/llegada` mockeado con `201` y `registradoEn: '2026-11-22T14:20:00Z'` | Transmite `POST`, actualiza `fechaLlegada` con `registradoEn`, limpia `sincronizacionPendiente: false` y elimina la acción de `outbox` | Verificado en `useConnectivity.test.ts` (`24/24`, `1` en `-t "REPORTAR_LLEGADA"`) y `offlineQueue.test.ts` (`15/15`) en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:09 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-11` | Mapeo de hito `LLEGADA_TERRENO` desde `GET /api/misiones/{id}` y renderizado destacado en `MisionBitacoraTimeline` | Integración / UI (CA-4, CA-6) | Servicios / Componentes | Alta | Respuesta `GET /api/misiones/{id}` con hito `LLEGADA_TERRENO` en `bitacoraTiempos` | Hito `{ hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }` | `obtenerDetalleMision` extrae `fechaLlegada`; `MisionBitacoraTimeline` destaca `"Llegada a Terreno"` con coordenadas y responsable | Verificado en `misionesService.test.ts` (`64/64`) y `MisionDetalleShared.test.tsx` (`7/7`) en Re-Test `07/12/2026` | APROBADO | 02/12/2026 20:39 | 07/12/2026 13:08 | feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla |
| `CP-H42-PWA-12` | Protección perimetral en `src/proxy.ts` (redirección a `/terreno/login` sin cookie vs `200 OK` con cookie en `/cuadrilla/misiones/[id]`) | Seguridad / Perímetro | Sistema / HTTP | Alta | Servidor Next.js productivo compilado con `npx next start -p 3003` tras resolver `BUG-H42-PWA-07` | `GET /terreno/cuadrilla/misiones/70000000-...-0001` sin cookie vs con cookie `sgrai_auth_token` | `307 Temporary Redirect` hacia `/terreno/login?returnUrl=...` sin cookie; `200 OK` con cookie | Verificado en vivo en Re-Test `07/12/2026 13:09` sobre `localhost:3003`: `307` sin cookie y `200 OK` (`text/html`) con cookie | APROBADO | 02/12/2026 20:43 | 07/12/2026 13:09 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `CP-H42-PWA-13` | Compilación TypeScript (`tsc --noEmit`), empaquetado productivo Next.js (`npm run build`) y análisis ESLint (`npm run lint`) | Estática / Compilación | Sistema | Alta | Rama `feature/H42-reporte-llegada-cuadrilla` con dependencias instaladas | Comandos `npx tsc --noEmit`, `npm run lint`, `npm run build` | Exit code `0` en las tres herramientas, `0` errores ESLint y artefacto productivo generado | Re-Test `07/12/2026 13:07 - 13:08` exitoso: `tsc` `exit 0`, `lint` `0` warnings y `npm run build` `exit 0` (`8/8` estáticas, `9` rutas) | APROBADO | 02/12/2026 20:40 | 07/12/2026 13:08 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `CP-H42-PWA-14` | Verificación de diseño plano (`0px`), iconografía exclusiva `lucide-react` (`0` emojis) y tipografía Noto Sans auto-alojada (`next/font/local`) | UI / Estándar Visual | Estática / CSS | Media | Código fuente en `src/`, `layout.tsx`, `tokens.css` y `CuadrillaDetailPage.module.css` | Búsqueda regex de emojis, `next/font/google` y `border-radius` | `0` emojis en `src/`, `0` imports de `next/font/google`, esquinas rectas `0px` | Verificado en Re-Test `07/12/2026`: `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`, `border-radius: 0` | APROBADO | 02/12/2026 20:40 | 07/12/2026 13:07 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-15` | Verificación de infraestructura PWA: headers de `public/sw.js` (`Service-Worker-Allowed: /terreno`) y `manifest.webmanifest` | Infraestructura PWA | Sistema / HTTP | Media | Servidor Next.js productivo compilado tras resolver `BUG-H42-PWA-07` | `GET /terreno/sw.js` y `GET /terreno/manifest.webmanifest` | `sw.js` con `Service-Worker-Allowed: /terreno` y `Cache-Control: no-cache`; `manifest` válido en `es-CL` | Verificado en vivo en Re-Test `07/12/2026 13:09`: `200 OK` en `/terreno/sw.js` (`Service-Worker-Allowed: /terreno`) y `/terreno/manifest.webmanifest` (`es-CL`) | APROBADO | 02/12/2026 20:43 | 07/12/2026 13:09 | fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07) |
| `CP-H42-PWA-16` | Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (`AGENTS.md §5`) | Documentación | Documental | Media | Archivo `docs/manuals/H42-reporte-llegada-cuadrilla.md` | Revisión estructural frente a `AGENTS.md §5` y textos reales de UI | Incluye propósito, permisos GPS (`Permitir mientras la app está en uso`), contingencia, pasos UI y sección `Comportamiento sin Conexión` | Manual de `65` líneas verificado vigente en Re-Test `07/12/2026` y alineado con `CuadrillaMisionDetailPage` y `ConnectionStatusBadge` | APROBADO | 02/12/2026 20:38 | 07/12/2026 13:07 | docs(cuadrilla): agregar manual H40 y actualizar manual H42, contratos API, componentes y matriz QA |

---

## 4. Bloque TSV Consolidado (Exportable a Hoja de Cálculo)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H42-PWA-09	Reversión incompleta de REPORTAR_LLEGADA ante rechazo diferido 403/409/400/422, ausencia de sgrai:sync-error y omisión en obtenerReferenciasOutboxPendientes	Offline-First / Manejo de Errores	Hooks / Servicios	Alta	Misión EN_CURSO sin arribo remoto con REPORTAR_LLEGADA pendiente en outbox y fechaLlegada/hitoLlegada locales	Respuesta HTTP 403 o 409 incompatible al drenar outbox seguida de obtenerDetalleMision(misionId)	Limpia fechaLlegada: null y datosAdicionales.hitoLlegada, elimina acción del outbox antes de reconciliar, emite sgrai:sync-error e incluye REPORTAR_LLEGADA en obtenerReferenciasOutboxPendientes	useConnectivity.ts:990-1003 mantiene fechaLlegada/hitoLlegada sin emitir sgrai:sync-error, obtenerDetalleMision re-hidrata el arribo en EN_CURSO y useConnectivity.test.ts omite pruebas 403/409 para REPORTAR_LLEGADA	ABIERTO	07/12/2026 13:07	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-08	Eliminación accidental de .dispatchActionsTitle en MisionDetailLayout.module.css (regresión Patrulla) y duplicación en contratos-terreno.md	Regresión Merge / Contrato Documental	Estática / CSS / Docs	Media	Rama feature/H42-reporte-llegada-cuadrilla tras integrar origin/develop	rg -n dispatchActionsTitle src/ y rg -n "^### 2\." docs/api/contratos-terreno.md	Conservar .dispatchActionsTitle para patrulla/misiones/[id]/page.tsx:438 y mantener numeración única sin duplicar H41/H69 en contratos-terreno.md	.dispatchActionsTitle ausente en MisionDetailLayout.module.css (undefined en Patrulla L438); contratos-terreno.md duplica H41/H69 (2.2 y 2.5) y numera 2.4 dos veces	ABIERTO	07/12/2026 13:08	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-07	Marcadores de conflicto Git sin resolver en MisionDetailLayout.module.css rompen npm run build	Build / Regresión Merge	Sistema / CSS	Crítica	Rama feature/H42-reporte-llegada-cuadrilla tras integrar origin/develop	Archivo src/components/misiones/MisionDetailLayout.module.css (L160-543) y npm run build	Hoja CSS válida libre de marcadores Git y build productivo exitoso (exit 0)	Resueltos los 6 bloques de conflicto en MisionDetailLayout.module.css, ajustado size="md" en contingencia y npm run build completado con exit 0 (9 rutas)	CORREGIDO	05/12/2026 20:40	07/12/2026 13:08	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
BUG-H42-PWA-01	Regresión de estado terminal COMPLETADA en 409, sobrescritura de fechaInicio en 201 y encolamiento indebido en 422 en reportarLlegadaCuadrilla	Funcional / Regla ICS	Servicios	Alta	Misión aceptada (fechaInicio previa) o en estado terminal COMPLETADA; respuestas HTTP 201, 409 y 422	POST /api/misiones/{id}/llegada con 409 ("...estado COMPLETADA"), 201 (registradoEn) o 422	409 terminal lanza MisionServiceError(409) sin pasar a EN_CURSO; 201 conserva misionBase.fechaInicio; 422 lanza error sin encolar	Verificado vigente tras fusión en Re-Test 07/12/2026: misionesService.test.ts (64/64) mantiene lista positiva 409, fechaInicio y rechazo 422	CORREGIDO	02/12/2026 20:40	07/12/2026 13:08	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-02	Pérdida de sincronizacionPendiente en obtenerDetalleMision tras llegada offline y bloque duplicado RECHAZAR_MISION en useConnectivity	Offline-First / Persistencia	Servicios / Hooks	Alta	Misión EN_CURSO con REPORTAR_LLEGADA pendiente en outbox y sincronizacionPendiente: true	GET /api/misiones/{id} (estado: EN_CURSO sin hito LLEGADA_TERRENO); drenado RECHAZAR_MISION con 403/409	obtenerDetalleMision preserva sincronizacionPendiente: true hasta sincronizar llegada; useConnectivity sin bloque duplicado	Verificado vigente en Re-Test 07/12/2026: misionesService.ts conserva sincronizacionPendiente y useConnectivity.ts mantiene un solo bloque RECHAZAR_MISION (24/24)	CORREGIDO	02/12/2026 20:40	07/12/2026 13:08	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-03	Error HTTP 404 por doble prefijo /terreno/terreno/ en NuevaMisionBanner desde bandeja /cuadrilla/misiones	Funcional / Navegación	Integración / Componentes	Alta	next.config.ts con basePath: "/terreno" y alerta mision:asignada en CuadrillaMisionesPage	urlDetalle en CuadrillaMisionesPage.tsx:167 y CuadrillaMisionesPage.test.tsx	urlDetalle debe ser ruta relativa /cuadrilla/misiones/{id} para evitar doble prefijo basePath	Verificado vigente en Re-Test 07/12/2026: CuadrillaMisionesPage.tsx usa ruta relativa /cuadrilla/misiones/{id} sin regresión tras merge	CORREGIDO	02/12/2026 20:43	07/12/2026 13:08	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-04	Uso de as never en apiClient.POST('/api/misiones/{id}/llegada') y desalineación de contrato/métricas en docs/	Contrato OpenAPI / Documental	Estática / Documentación	Media	Archivo src/services/misionesService.ts, api-generated.d.ts, contratos-terreno.md y matriz-pruebas-terreno.md	rg -n "as never" src/ y revisión de contratos-terreno.md / matriz-pruebas-terreno.md	Tipado estricto sin as never; documentación refleja { latitud, longitud, observaciones? } y métricas reales	Verificado vigente en Re-Test 07/12/2026: 0 as never en producción (tsc 0), contrato 2.2.b presente y matriz QA en 78 / 538	CORREGIDO	02/12/2026 20:41	07/12/2026 13:07	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-05	Bajo contraste (2.67:1) en .arrivalButton, botón de contingencia < 48px (44px) y exclusión de ancho completo en TerrenoLayout	UI / Accesibilidad / Ergonomía	Estática / CSS	Media	Hojas CSS CuadrillaDetailPage.module.css, Button.module.css y src/app/(terreno)/layout.tsx	.arrivalButton (L28-34), size="md" + .contingencyButton (L52-55) y RUTAS_ANCHO_COMPLETO	Contraste >= 4.5:1 (WCAG AA), botones de acción >= 48px y layout homologado entre patrulla y cuadrilla	Verificado vigente en Re-Test 07/12/2026: contraste #24272B/#4FAE9B (5.61:1), size="md" (min-height: 48px) y ancho completo activos	CORREGIDO	02/12/2026 20:41	07/12/2026 13:07	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
BUG-H42-PWA-06	Cobertura ausente de obtenerCoordenadasGps, RBAC/offline H42 en CuadrillaDetailPage.test.tsx y fallback localhost:3001 en socketClient.ts	Cobertura / Tiempo Real	Unitaria / Integración	Media	Suites misionesService.test.ts, CuadrillaDetailPage.test.tsx, socketClient.ts y NotificacionesTerrenoContext.tsx	Bloques obtenerCoordenadasGps, H42 UI, socketClient.ts y reconciliarMisiones()	Cobertura explícita de éxito/errores GPS, RBAC/offline/errores H42 en UI, origen dinámico en socket y reconciliación cuadrilla	Verificado vigente en Re-Test 07/12/2026: 5/5 tests GPS, 7/7 en -t "Reporte de Llegada a Terreno", socketClient.ts y reconciliación cuadrilla aprobados	CORREGIDO	02/12/2026 20:42	07/12/2026 13:08	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
CP-H42-PWA-01	Prioridad de flujo H40 sobre H42: ocultar "Llegada a Terreno" mientras la misión está DESPACHADA y mostrar "Aceptar Asignación"	Funcional / UI (CA-1)	Componentes	Alta	Usuario DELEGADO_CUADRILLA con permiso misiones:terreno:ejecutar, unidadActiva: true y misión DESPACHADA	CuadrillaMisionDetailPage renderizada con mockMisionDespachada (estado: 'DESPACHADA')	Se muestra "Aceptar Asignación" y "Rechazar Misión"; el botón "Llegada a Terreno" permanece oculto hasta aceptar	Verificado en Re-Test 07/12/2026 en CuadrillaDetailPage.test.tsx (32/32 passed)	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts
CP-H42-PWA-02	Habilitación del botón destacado "Llegada a Terreno" tras aceptar la asignación (estado EN_CURSO sin arribo previo)	Funcional / UI (CA-1)	Componentes	Crítica	Misión en estado EN_CURSO sin fechaLlegada ni datosAdicionales.hitoLlegada, unidadActiva: true y permiso misiones:terreno:ejecutar	mockMisionEnCursoSinLlegada (estado: 'EN_CURSO', fechaLlegada: null)	Renderiza tarjeta "Confirmación de arribo" con botón destacado "Llegada a Terreno"	Verificado en Re-Test 07/12/2026 en CuadrillaDetailPage.test.tsx (32/32 passed)	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-03	Ocultamiento de "Llegada a Terreno" y modo "Solo lectura" en misiones COMPLETADA, RECHAZADA o con cuadrilla desactivada	Seguridad / Regla Negocio	Componentes	Alta	Misión en estado COMPLETADA o unidad desactivada (unidadActiva: false)	mockMisionCompletada (estado: 'COMPLETADA')	No renderiza "Llegada a Terreno" y muestra aviso "Solo lectura"	Verificado en Re-Test 07/12/2026 en CuadrillaDetailPage.test.tsx (32/32 passed)	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-04	Invocación online a POST /api/misiones/{id}/llegada con respuesta 201 Created, toast y transición a "En Trabajos de Terreno"	Funcional / Integración (CA-2, CA-3)	Servicios / Componentes	Crítica	navigator.onLine = true, misión EN_CURSO y coordenadas válidas { latitud: -39.81422, longitud: -73.24591 }	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y clic en "Llegada a Terreno"	Envía POST a /api/misiones/{id}/llegada, persiste estado: 'EN_CURSO' y fechaLlegada, emite toast "Llegada registrada" y muestra "En Trabajos de Terreno"	misionesService.test.ts (64/64) y CuadrillaDetailPage.test.tsx (32/32) aprueban flujo online en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-05	Validación estricta de rangos WGS84 ([-90, 90] / [-180, 180]) y sanitización de observaciones en validarPayloadLlegadaMision	Validación / Negativa	Unitaria	Alta	Función validarPayloadLlegadaMision importada desde src/services/misionesService.ts	Válido { latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }; inválidos latitud: -95, longitud: 200	Acepta coordenadas válidas recortando observaciones; lanza MisionServiceError(400) ante latitud/longitud fuera de rango	misionesService.test.ts aprueba 3/3 pruebas en -t "validarPayloadLlegadaMision" en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-06	Manejo de error GeolocationError (permiso denegado / timeout / indisponibilidad) y flujo de contingencia con ubicación georreferenciada de la misión	Hardware / Resiliencia (CA-2)	Componentes / Servicios	Alta	Misión EN_CURSO con coordenadas: { lat: -39.81422, lng: -73.24591 } y fallo GPS (PERMISO_DENEGADO)	Mocks de navigator.geolocation.getCurrentPosition y clic en botón de contingencia	Muestra alerta role="alert", ejecuta fallback en timeout y habilita "Registrar llegada con ubicación de la misión"	Verificado en CuadrillaDetailPage.test.tsx (32/32) y 5/5 pruebas obtenerCoordenadasGps en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42)
CP-H42-PWA-07	Manejo idempotente de 409 Conflict cuando la llegada ya había sido reportada previamente en el servidor	Concurrencia / Idempotencia	Servicios	Alta	Misión reportada doblemente; API responde 409 con "La llegada a terreno ya fue reportada"	response: { status: 409 }, error: { message: 'La llegada a terreno ya fue reportada' }	Retorna yaReportadaPreviamente: true, enColaOffline: false, estado EN_CURSO y persiste localmente sin error bloqueante	Verificado en misionesService.test.ts (64/64 passed) en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-08	Rechazo explícito ante 403 Forbidden sin encolar mutación en outbox	Seguridad / RBAC (CA-7)	Servicios / Componentes	Crítica	Usuario sin permiso misiones:terreno:ejecutar o no delegado de la cuadrilla; API responde 403	response: { status: 403 }, error: { message: 'No es el delegado asignado' } y renderizado sin permiso	Lanza MisionServiceError(403) sin guardar estado optimista ni encolar REPORTAR_LLEGADA; oculta botón en UI	Verificado en misionesService.test.ts y CuadrillaDetailPage.test.tsx (permisoEjecutar: false) en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-09	Persistencia optimista en IndexedDB y encolamiento REPORTAR_LLEGADA en outbox sin cobertura celular (navigator.onLine === false)	Offline-First / Persistencia	Servicios / Componentes	Crítica	Dispositivo sin señal (navigator.onLine = false) y coordenadas capturadas	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y flujo offline UI con onLine = false	Guarda localmente estado: 'EN_CURSO', sincronizacionPendiente: true y encola { tipo: 'REPORTAR_LLEGADA', metodo: 'POST' }	Verificado en misionesService.test.ts y CuadrillaDetailPage.test.tsx en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-10	Drenado automático exitoso (201) de acción REPORTAR_LLEGADA desde outbox al reconectar, limpiando sincronizacionPendiente	Offline-First / Sincronización	Hooks / IndexedDB	Crítica	Acción REPORTAR_LLEGADA en outbox y misión local con sincronizacionPendiente: true	POST /api/misiones/mis-cuad-42/llegada mockeado con 201 y registradoEn: '2026-11-22T14:20:00Z'	Transmite POST, actualiza fechaLlegada con registradoEn, limpia sincronizacionPendiente: false y elimina la acción de outbox	Verificado en useConnectivity.test.ts (24/24, 1 en -t "REPORTAR_LLEGADA") y offlineQueue.test.ts (15/15) en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:09	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-11	Mapeo de hito LLEGADA_TERRENO desde GET /api/misiones/{id} y renderizado destacado en MisionBitacoraTimeline	Integración / UI (CA-4, CA-6)	Servicios / Componentes	Alta	Respuesta GET /api/misiones/{id} con hito LLEGADA_TERRENO en bitacoraTiempos	Hito { hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }	obtenerDetalleMision extrae fechaLlegada; MisionBitacoraTimeline destaca "Llegada a Terreno" con coordenadas y responsable	Verificado en misionesService.test.ts (64/64) y MisionDetalleShared.test.tsx (7/7) en Re-Test 07/12/2026	APROBADO	02/12/2026 20:39	07/12/2026 13:08	feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla
CP-H42-PWA-12	Protección perimetral en src/proxy.ts (redirección a /terreno/login sin cookie vs 200 OK con cookie en /cuadrilla/misiones/[id])	Seguridad / Perímetro	Sistema / HTTP	Alta	Servidor Next.js productivo compilado con npx next start -p 3003 tras resolver BUG-H42-PWA-07	GET /terreno/cuadrilla/misiones/70000000-...-0001 sin cookie vs con cookie sgrai_auth_token	307 Temporary Redirect hacia /terreno/login?returnUrl=... sin cookie; 200 OK con cookie	Verificado en vivo en Re-Test 07/12/2026 13:09 sobre localhost:3003: 307 sin cookie y 200 OK (text/html) con cookie	APROBADO	02/12/2026 20:43	07/12/2026 13:09	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
CP-H42-PWA-13	Compilación TypeScript (tsc --noEmit), empaquetado productivo Next.js (npm run build) y análisis ESLint (npm run lint)	Estática / Compilación	Sistema	Alta	Rama feature/H42-reporte-llegada-cuadrilla con dependencias instaladas	Comandos npx tsc --noEmit, npm run lint, npm run build	Exit code 0 en las tres herramientas, 0 errores ESLint y artefacto productivo generado	Re-Test 07/12/2026 13:07 - 13:08 exitoso: tsc exit 0, lint 0 warnings y npm run build exit 0 (8/8 estáticas, 9 rutas)	APROBADO	02/12/2026 20:40	07/12/2026 13:08	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
CP-H42-PWA-14	Verificación de diseño plano (0px), iconografía exclusiva lucide-react (0 emojis) y tipografía Noto Sans auto-alojada (next/font/local)	UI / Estándar Visual	Estática / CSS	Media	Código fuente en src/, layout.tsx, tokens.css y CuadrillaDetailPage.module.css	Búsqueda regex de emojis, next/font/google y border-radius	0 emojis en src/, 0 imports de next/font/google, esquinas rectas 0px	Verificado en Re-Test 07/12/2026: EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts, border-radius: 0	APROBADO	02/12/2026 20:40	07/12/2026 13:07	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-15	Verificación de infraestructura PWA: headers de public/sw.js (Service-Worker-Allowed: /terreno) y manifest.webmanifest	Infraestructura PWA	Sistema / HTTP	Media	Servidor Next.js productivo compilado tras resolver BUG-H42-PWA-07	GET /terreno/sw.js y GET /terreno/manifest.webmanifest	sw.js con Service-Worker-Allowed: /terreno y Cache-Control: no-cache; manifest válido en es-CL	Verificado en vivo en Re-Test 07/12/2026 13:09: 200 OK en /terreno/sw.js (Service-Worker-Allowed: /terreno) y /terreno/manifest.webmanifest (es-CL)	APROBADO	02/12/2026 20:43	07/12/2026 13:09	fix(ui): resolver marcadores de conflicto en MisionDetailLayout.module.css y usar size md en contingencia (BUG-H42-PWA-07)
CP-H42-PWA-16	Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (AGENTS.md §5)	Documentación	Documental	Media	Archivo docs/manuals/H42-reporte-llegada-cuadrilla.md	Revisión estructural frente a AGENTS.md §5 y textos reales de UI	Incluye propósito, permisos GPS (Permitir mientras la app está en uso), contingencia, pasos UI y sección Comportamiento sin Conexión	Manual de 65 líneas verificado vigente en Re-Test 07/12/2026 y alineado con CuadrillaMisionDetailPage y ConnectionStatusBadge	APROBADO	02/12/2026 20:38	07/12/2026 13:07	docs(cuadrilla): agregar manual H40 y actualizar manual H42, contratos API, componentes y matriz QA
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable (Segundo Re-Test `07/12/2026`)

### 5.1 Suite completa y subconjunto dirigido de HU-42 (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada (`07/12/2026 13:07`):

```text
 Test Files  78 passed (78)
      Tests  538 passed (538)
   Start at  13:07:09
   Duration  16.55s (transform 6.08s, setup 19.54s, collect 34.96s, tests 34.99s, environment 94.62s, prepare 11.14s)
```

*(Auditoría inicial `02/12/2026`: `62` archivos / `336` pruebas; primer Re-Test `05/12/2026`: `73` archivos / `485` pruebas).*

Ejecutar los `5` archivos directamente vinculados con HU-42:

```bash
npx vitest run \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx" \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/services/__tests__/offlineQueue.test.ts \
  src/components/misiones/__tests__/MisionDetalleShared.test.tsx
```

Salida observada (`07/12/2026 13:08`):

```text
 ✓ src/services/__tests__/offlineQueue.test.ts (15 tests) 62ms
 ✓ src/services/__tests__/misionesService.test.ts (64 tests) 98ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (24 tests) 237ms
 ✓ src/components/misiones/__tests__/MisionDetalleShared.test.tsx (7 tests) 406ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (32 tests) 2616ms

 Test Files  5 passed (5)
      Tests  142 passed (142)
   Start at  13:08:06
   Duration  5.39s (transform 1.81s, setup 978ms, collect 3.85s, tests 3.42s, environment 4.23s, prepare 566ms)
```

### 5.2 Ejecución filtrada por nombre de bloque (`npm test -- -t "..."`)

```bash
npm test -- -t "Reporte de Llegada a Terreno"
npm test -- -t "reportarLlegadaCuadrilla"
npm test -- -t "validarPayloadLlegadaMision"
npm test -- -t "obtenerCoordenadasGps"
npm test -- -t "REPORTAR_LLEGADA"
```

Salidas observadas (`07/12/2026 13:08 - 13:09`):

- `-t "Reporte de Llegada a Terreno"`: `1 passed | 77 skipped (78)` test files, `7 passed | 531 skipped (538)` tests (`13.37s`).
- `-t "reportarLlegadaCuadrilla"`: `2 passed | 76 skipped (78)` test files, `11 passed | 527 skipped (538)` tests (`12.68s`).
- `-t "validarPayloadLlegadaMision"`: `1 passed | 77 skipped (78)` test files, `3 passed | 535 skipped (538)` tests (`12.77s`).
- `-t "obtenerCoordenadasGps"`: `1 passed | 77 skipped (78)` test files, `5 passed | 533 skipped (538)` tests (`12.66s`).
- `-t "REPORTAR_LLEGADA"`: `1 passed | 77 skipped (78)` test files, `1 passed | 537 skipped (538)` tests (`12.61s`).

### 5.3 Verificación de tipos TypeScript, ESLint y Build de producción

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Salidas observadas (`07/12/2026 13:07 - 13:08`):

- `npx tsc --noEmit`: exit code `0` (`0` errores).
- `npm run lint`: exit code `0` (`0` errores, `0` advertencias).
- `npm run build` (Next.js `16.3.4` Webpack): **APROBADO (exit code `0`)**, `✓ Compiled successfully in 4.1s`, `✓ Finished TypeScript in 5.1s`, `✓ Generating static pages using 11 workers (8/8) in 797ms`, `9` rutas generadas (`/`, `/_not-found`, `/cuadrilla/misiones`, `/cuadrilla/misiones/[id]`, `/login`, `/manifest.webmanifest`, `/patrulla/misiones`, `/patrulla/misiones/[id]`, `/perfil`).

### 5.4 Verificaciones estáticas y detección de regresiones de fusión

```bash
rg -n "^(<<<<<<<|=======|>>>>>>>)" src docs public || echo "OK: sin marcadores conflicto"
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "as never" src/ --glob "!*__tests__*" --glob "!*.test.*" || echo "OK: 0 as never en produccion"
rg -n "DEV_PATRULLA_TOKEN|DEV_PATRULLA_USER_ID" src/ || echo "OK: sin tokens bypass"
rg -n "dispatchActionsTitle" src/
rg -n "^### 2\." docs/api/contratos-terreno.md
```

Salidas observadas (`07/12/2026 13:07 - 13:08`):

- `OK: sin marcadores conflicto` (`BUG-H42-PWA-07` corregido).
- `OK: sin Google Fonts`
- `OK: 0 as never en produccion`
- `OK: sin tokens bypass`
- Escaneo regex de emojis Unicode en `src/`: `EMOJI_CHECK_DONE hits=0`.
- `rg -n "dispatchActionsTitle" src/` -> `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:438` (sin definición vigente en `MisionDetailLayout.module.css`, `BUG-H42-PWA-08`).
- `rg -n "^### 2\." docs/api/contratos-terreno.md` -> duplicación de H41/H69 (`2.2` y `2.5`) y numeración repetida `2.4` (`BUG-H42-PWA-08`).

### 5.5 Verificación HTTP en vivo contra servidor compilado (`http://localhost:3003`) y contratos `sgrai-api`

Iniciar el servidor productivo compilado en puerto temporal `3003`:

```bash
npx next start -p 3003
```

1. **Acceso sin cookie a detalle de misión de cuadrilla (esperado `307 Temporary Redirect`):**

```bash
curl -i -s "http://localhost:3003/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001"
```

Respuesta HTTP real observada (`07/12/2026 13:09`):

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000001
Date: Mon, 07 Dec 2026 16:09:19 GMT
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

Respuesta HTTP real observada (`07/12/2026 13:09`):

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Mon, 07 Dec 2026 16:09:19 GMT
```

3. **Service Worker y Web App Manifest (`CP-H42-PWA-15`):**

```bash
curl -i -s "http://localhost:3003/terreno/sw.js"
curl -i -s "http://localhost:3003/terreno/manifest.webmanifest"
```

Respuestas HTTP reales observadas (`07/12/2026 13:09`):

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
| **CA-3:** Invocar `POST /api/misiones/{id}/llegada` enviando las coordenadas capturadas | `sgrai-pwa` (`reportarLlegadaCuadrilla`, `useConnectivity`, `obtenerDetalleMision`) | Envío online (`201`), idempotencia `409`, `as never` eliminado (`BUG-H42-PWA-04`) y sincronización offline `201` aprobados; observada reversión incompleta si `403`/`409` falla diferidamente al reconectar (`BUG-H42-PWA-09`) | **Observado (Offline)** | `CP-H42-PWA-04`, `CP-H42-PWA-07`, `CP-H42-PWA-09`, `CP-H42-PWA-10`, `BUG-H42-PWA-09` |
| **CA-4:** Registrar hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, latitud, longitud y usuario | `sgrai-api` (persistencia DB) + `sgrai-pwa` (`obtenerDetalleMision`, `MisionBitacoraTimeline`) | Persistencia transaccional en PostgreSQL/PostGIS corresponde a `sgrai-api`; la PWA consume `201` y mapea `LLEGADA_TERRENO` en bitácora | **Aprobado (PWA)** | `CP-H42-PWA-04`, `CP-H42-PWA-11` |
| **CA-5:** Actualizar `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion` de miembros de cuadrilla | `sgrai-api` (transacción DB) + `sgrai-pwa` (lectura DTO `miembrosActualizados`) | Actualización de tabla `personal` ejecutada en `sgrai-api`; la PWA procesa `miembrosActualizados` desde la respuesta `201` | **Aprobado (PWA)** | `CP-H42-PWA-04` |
| **CA-6:** Emitir notificación WebSocket `mision:hito_registrado` impactando línea de tiempo del Encargado (H23) | `sgrai-api` (emisión) + `sgrai-web` (H23) + `sgrai-pwa` (sincronización local) | Emisión de `mision:hito_registrado` corresponde a `sgrai-api`/`sgrai-web`; `socketClient.ts` usa `window.location.origin` y `reconciliarMisiones()` cubre cuadrilla (`BUG-H42-PWA-06`) | **Aprobado (PWA)** | `CP-H42-PWA-11`, `BUG-H42-PWA-06` |
| **CA-7:** El endpoint debe requerir el permiso RBAC `misiones:terreno:ejecutar` | `sgrai-api` (RBAC backend) + `sgrai-pwa` (`CuadrillaMisionDetailPage`, `misionesService`) | `CuadrillaDetailPage.test.tsx` cubre `permisoEjecutar: false` en `EN_CURSO` y manejo de error `403`; `reportarLlegadaCuadrilla` rechaza `403` sin encolar; falta reversión diferida `403` en `useConnectivity` (`BUG-H42-PWA-09`) | **Observado (Offline)** | `CP-H42-PWA-08`, `CP-H42-PWA-12`, `BUG-H42-PWA-09` |
| **Calidad, Build de Producción, Merge CSS y Documentación (`AGENTS.md`)** | `sgrai-pwa` | `npm run build` (`exit 0`), `tsc`, `lint` (`0` warnings), `78` suites (`538` tests), verificación HTTP `localhost:3003`, Noto Sans local, `0` emojis y manual H42 aprobados; pendiente restaurar `.dispatchActionsTitle` en `MisionDetailLayout.module.css` y limpiar duplicación en `contratos-terreno.md` (`BUG-H42-PWA-08`) | **Observado (Merge)** | `CP-H42-PWA-12` .. `16`, `BUG-H42-PWA-07`, `BUG-H42-PWA-08` |
