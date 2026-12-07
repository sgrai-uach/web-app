# Auditoría Técnica y Matriz de Casos de Prueba — HU-[42]: Reporte de Llegada a Terreno por Delegado de Cuadrilla (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H42-reporte-llegada-cuadrilla`  
**Historia de Usuario:** HU-[42] — Reporte de llegada a terreno del equipo capturando hora y coordenadas geográficas actuales  
**Desarrollador Asignado:** `MayraCarrillo`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `02/12/2026 20:45 -03:00`  
**Fecha y Hora de Ciclo Re-Test Final:** `05/12/2026 20:41 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, ESLint 9, IndexedDB `idb` 8.0.2, `openapi-fetch` 0.17.0  
**Dictamen de Auditoría:** **OBSERVADO / NO APTO PARA INTEGRACIÓN EN `develop` (`6` defectos iniciales `CORREGIDOS`; `1` defecto **Crítico** de regresión `ABIERTO`: `BUG-H42-PWA-07`; `13` casos base `APROBADO`, `1` `FALLIDO`, `2` `BLOQUEADO` de `23` casos totales)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades establecida en la arquitectura del sistema SGRAI (`AGENTS.md §1`), la persistencia transaccional en PostgreSQL/PostGIS (inserción del hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, transición de estado y actualización de `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion`), la validación RBAC de servidor (`misiones:terreno:ejecutar` y verificación de delegado asignado) y la emisión WebSocket del evento `mision:hito_registrado` hacia la línea de tiempo vertical del Encargado (`sgrai-web`, H23) residen en el backend `sgrai-api`.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), el alcance verificado en la rama `feature/H42-reporte-llegada-cuadrilla` comprende:

- Visibilidad y control de acceso RBAC del botón **"Llegada a Terreno"** dentro de la tarjeta **"Confirmación de arribo"** en `/cuadrilla/misiones/[id]`, habilitado tras aceptar la asignación (H40, estado `EN_CURSO`), junto con la transición visual al panel **"En Trabajos de Terreno"** y despliegue de la hora de arribo.
- Integración con la **Geolocation API** (`obtenerCoordenadasGps`) con estrategia de alta precisión (`enableHighAccuracy: true`) y respaldo automático estándar ante `TIMEOUT` o `POSITION_UNAVAILABLE`, manejo de errores (`GeolocationError`) y botón de contingencia **"Registrar llegada con ubicación de la misión"**.
- Invocación tipada al endpoint `POST /api/misiones/{id}/llegada` mediante `apiClient` (`openapi-fetch`) y tipos generados desde OpenAPI (`src/types/api-generated.d.ts`), validación de rangos WGS84 (`validarPayloadLlegadaMision`) y gestión de idempotencia ante respuestas `409 Conflict`.
- Operación **Offline-First** mediante almacenamiento optimista en IndexedDB (`idb`) y cola `outbox` (`REPORTAR_LLEGADA`), sincronización automática en `useConnectivity` y visualización del estado de cola en `ConnectionStatusBadge` y `MisionEstadoActivoCard`.
- Navegación desde alertas en tiempo real (`NuevaMisionBanner`, `NotificacionesTerrenoContext`), diseño plano institucional (`Flat UI`, esquinas rectas `0px`, tipografía Noto Sans auto-alojada, iconografía `lucide-react` sin emojis, objetivos táctiles $\ge 48\text{px}$), suite automatizada Vitest y documentación en `docs/`.

---

## 1. Resumen Ejecutivo

Durante la auditoría técnica inicial ejecutada el `02/12/2026` sobre la rama `feature/H42-reporte-llegada-cuadrilla`, se detectaron **6 defectos reales** (`3` de severidad **Alta** y `3` de severidad **Media**: `BUG-H42-PWA-01` .. `BUG-H42-PWA-06`).

En el ciclo **Re-Test ejecutado el `05/12/2026 20:39 - 20:41 -03:00`**, tras los commits de corrección e integración (`fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas` y `merge: integrar origin/develop en feature/H42-reporte-llegada-cuadrilla resolviendo conflictos`), se verificó la **resolución completa de los 6 defectos iniciales** (`BUG-H42-PWA-01` .. `BUG-H42-PWA-06`), alcanzando **73 archivos / 485 pruebas aprobadas (`100%`)** en Vitest (`127/127` en el subconjunto dirigido de HU-42), `0` errores en ESLint y `0` errores en TypeScript (`tsc --noEmit`).

No obstante, el empaquetado de producción (`npm run build`) **falló con código de salida `1` (`PostCSSSyntaxError`)** debido a **6 bloques con marcadores de conflicto Git sin resolver** (`<<<<<<< HEAD` / `========` / `>>>>>>>> origin/develop`) remanentes tras la fusión con `origin/develop` en la hoja compartida `src/components/misiones/MisionDetailLayout.module.css` (`BUG-H42-PWA-07`, severidad **Crítica**). Este defecto impide generar el artefacto productivo (`CP-H42-PWA-13` en estado `FALLIDO`), afecta tanto a `CuadrillaMisionDetailPage` como a `PatrullaMisionDetailPage` y `MisionDetalleShared`, y mantiene bloqueada la re-verificación HTTP en vivo (`CP-H42-PWA-12` y `CP-H42-PWA-15`) tras la actualización de `next.config.ts`, por lo que la rama permanece rechazada para integración en `develop` hasta subsanar `BUG-H42-PWA-07`.

| Indicador / Verificación | Auditoría Inicial (`02/12/2026`) | Re-Test Final (`05/12/2026`) | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-42 PWA) | `22` casos | `23` casos | `1` defecto `ABIERTO`, `6` `CORREGIDO`, `13` `APROBADO`, `1` `FALLIDO`, `2` `BLOQUEADO` |
| Defectos abiertos por severidad | `0` Críticos, `3` Altos, `3` Medios | `1` Crítico, `0` Altos, `0` Medios | `BUG-H42-PWA-01` .. `06` verificados como `CORREGIDO`; surge regresión `BUG-H42-PWA-07` |
| Suite automatizada completa (`npm test -- --run`) | `62` archivos / `336` tests (`12.58s`) | `73` archivos / `485` tests (`13.18s`) | `100%` pass tras incorporar cobertura GPS/RBAC/offline y módulos integrados desde `develop` |
| Subconjunto dirigido HU-42 (`npx vitest run` 5 archivos) | `5` archivos / `72` tests (`3.12s`) | `5` archivos / `127` tests (`4.61s`) | `CuadrillaDetailPage` (`25`), `misionesService` (`60`), `useConnectivity` (`20`), `offlineQueue` (`15`), `MisionDetalleShared` (`7`) |
| Ejecución filtrada `-t "Reporte de Llegada a Terreno"` | `1` archivo (`4` passed / `332` skipped) | `1` archivo (`7` passed / `478` skipped) | Incorpora pruebas RBAC sin permiso, llegada offline y errores `403`/`409` en `CuadrillaDetailPage` |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | **APROBADO** (`0` errores, `0` advertencias) | Cumple `no-restricted-imports` (`next/font/google` bloqueado) |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, exit `0`) | **APROBADO** (`0` errores, exit `0`) | Aserción `as never` eliminada en `POST /api/misiones/{id}/llegada` (`BUG-H42-PWA-04` corregido) |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | **FALLIDO** (`exit 1`, `PostCSSSyntaxError`) | Falla en `src/components/misiones/MisionDetailLayout.module.css:166:10` por conflicto Git sin resolver |
| Verificación estática de emojis y fuentes en `src/` | **APROBADO** (`0` emojis, `next/font/local`) | **APROBADO** (`hits=0`, `OK: sin Google Fonts`) | Uso exclusivo de `lucide-react` y `next/font/local`; búsqueda de `as never` con `0` hallazgos |
| Verificación HTTP en vivo (`next start -p 3002`) | **OBSERVADO** (`404` en ruta de banner) | **BLOQUEADO** (pendiente build exitoso) | URL del banner corregida en `page.tsx:167` y validada en Vitest; `next start` bloqueado por `BUG-H42-PWA-07` |

---

## 2. Registro Técnico de Defectos

### `BUG-H42-PWA-07` — Marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css` rompen `npm run build`
- **Severidad:** **Crítica** (Regresión de Merge / Compilación de Producción / Bloqueante CI-CD)
- **Estado:** **ABIERTO** *(Detectado en Re-Test `05/12/2026`)*
- **Archivo afectado:** `src/components/misiones/MisionDetailLayout.module.css` (líneas `160–166`, `172–190`, `207–211`, `220–243`, `443–482`, `531–543`)
- **Consumidores directos:** `src/components/misiones/MisionDetalleShared.tsx:42`, `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx:60`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:53`
- **Descripción técnica:**
  Durante la resolución de conflictos del commit `merge: integrar origin/develop en feature/H42-reporte-llegada-cuadrilla resolviendo conflictos`, la hoja de estilos compartida `src/components/misiones/MisionDetailLayout.module.css` conservó **6 bloques de conflicto Git sin resolver** entre `HEAD:.../PatrullaDetailPage.module.css` y `origin/develop:src/components/misiones/MisionDetailLayout.module.css`.
  Debido a que Vitest (`JSDOM`) y `tsc --noEmit` no compilan ni parsean las hojas CSS Modules con PostCSS, las pruebas unitarias e integración continuaron aprobando, ocultando el fallo hasta la ejecución de `npm run build` (`next build --webpack`), que aborta la compilación con error sintáctico:
  `./src/components/misiones/MisionDetailLayout.module.css:166:10 Syntax error: ... Unknown word origin/develop`.
  La inspección de referencias cruzadas confirma que `MisionDetalleShared.tsx` y `PatrullaMisionDetailPage` dependen exclusivamente de las clases introducidas en `origin/develop` (`.actionCard`, `.dispatchActionsCard`, `.actionPrimaryButton`, `.dispatchButtonsGroup`, `.readOnlyNotice`, `.readOnlyNoticeInner`, `.notFoundCard`, `.notFoundTitle`, `.notFoundDescription`), mientras que `.acceptCard` y `.acceptTitle` de `HEAD` no tienen consumidores vigentes en `src/`.
- **Pasos para reproducir:**
  1. Situarse en la rama `feature/H42-reporte-llegada-cuadrilla`.
  2. Ejecutar `npm run build` o `rg -n "^(<<<<<<<|=======|>>>>>>>)" src`.
  3. Observar la falla inmediata de compilación en Webpack/PostCSS sobre `src/components/misiones/MisionDetailLayout.module.css:166`.
- **Comportamiento esperado:**
  Resolver íntegramente los 6 bloques de conflicto en `src/components/misiones/MisionDetailLayout.module.css` conservando las clases compartidas de `origin/develop` (`.actionCard`, `.dispatchActionsCard`, `.actionTitle`, `.actionDescription`, `.actionPrimaryButton`, `.dispatchButtonsGroup`, `.readOnlyNotice`, `.readOnlyNoticeInner`, `.notFoundCard`, `.notFoundTitle`, `.notFoundDescription`), eliminando clases obsoletas (`.acceptCard`, `.acceptTitle`) y duplicados (`.readOnlyNotice` en líneas `533–541`), y verificar `npm run build` con código de salida `0`.

---

### `BUG-H42-PWA-01` — Regresión de estado terminal `COMPLETADA` en `409 Conflict`, sobrescritura de `fechaInicio` en `201 Created` y encolamiento indebido ante `422` en `reportarLlegadaCuadrilla`
- **Severidad:** **Alta** (Integridad de Estados ICS / Precisión de Tiempos de Respuesta / Manejo de Errores)
- **Estado:** **CORREGIDO** *(Verificado en Re-Test `05/12/2026`)*
- **Archivo afectado:** `src/services/misionesService.ts` (líneas `278`, `303–316`, `338–353`)
- **Evidencia de Resolución (Re-Test `05/12/2026`):**
  1. **Lista positiva en `409 Conflict`:** Las líneas `303–316` aplican `/llegada.*ya fue reportada|ya fue reportada previamente/i`; cualquier otro conflicto (`COMPLETADA`, `CANCELADA`, `RECHAZADA`, etc.) sincroniza el detalle real y lanza `MisionServiceError(409, ...)` sin forzar `EN_CURSO`.
  2. **Preservación de `fechaInicio` en `201 Created`:** La línea `278` prioriza `misionBase.fechaInicio || resData.registradoEn || new Date().toISOString()`, preservando el inicio de trayecto capturado en H40.
  3. **Manejo explícito de `422`:** Las líneas `338–353` incluyen `status === 422` entre los errores de validación no encolables en `outbox`.
  4. **Cobertura automatizada:** `src/services/__tests__/misionesService.test.ts` (líneas `646–723`) incorpora y aprueba las `3` pruebas unitarias de regresión asociadas a `BUG-H42-PWA-01`.

---

### `BUG-H42-PWA-02` — Pérdida de bandera `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity`
- **Severidad:** **Alta** (Consistencia Offline-First / Integridad de Caché IndexedDB)
- **Estado:** **CORREGIDO** *(Verificado en Re-Test `05/12/2026`)*
- **Archivos afectados:** `src/services/misionesService.ts` (líneas `775–777`, `861–872`, `1288–1324`), `src/hooks/useConnectivity.ts` (líneas `871–921`)
- **Evidencia de Resolución (Re-Test `05/12/2026`):**
  1. `obtenerDetalleMision` evalúa `tieneLlegadaLocalPendiente` (`misionesService.ts:861–872`) y conserva tanto `fechaLlegadaResuelta` (`L1288–1290`) como `sincronizacionPendiente: mantenerOptimista` (`L1324`) mientras el hito `LLEGADA_TERRENO` no exista en el servidor.
  2. `sincronizarMisiones` limpia `sincronizacionPendiente: esEstadoTerminal ? false : mantenerOptimista` (`L775–777`) ante estados terminales confirmados (`COMPLETADA`, `CANCELADA`, `RECHAZADA`, `FINALIZADA`, `CERRADA`).
  3. En `useConnectivity.ts`, el bloque duplicado corrupto de `RECHAZAR_MISION` fue eliminado, quedando un único manejador consistente (`L871–921`).
  4. `misionesService.test.ts` (`L725–766`) valida la preservación de `sincronizacionPendiente` y `fechaLlegada` tras llegada offline.

---

### `BUG-H42-PWA-03` — Error `HTTP 404` por doble prefijo `/terreno/terreno/` al navegar desde `NuevaMisionBanner` en la bandeja de Cuadrilla
- **Severidad:** **Alta** (Funcional / Navegación Crítica hacia Flujo H40/H42)
- **Estado:** **CORREGIDO** *(Verificado en código y pruebas de componente en Re-Test `05/12/2026`; re-verificación HTTP en vivo pendiente de `BUG-H42-PWA-07`)*
- **Archivo afectado:** `src/app/(terreno)/cuadrilla/misiones/page.tsx` (línea `167`)
- **Evidencia de Resolución (Re-Test `05/12/2026`):**
  `CuadrillaMisionesPage` suministra ahora ruta relativa `urlDetalle={`/cuadrilla/misiones/${ultimaMisionAsignada.misionId}`}` (`L167`), homologada con `basePath: "/terreno"`. La prueba en `src/app/(terreno)/cuadrilla/misiones/__tests__/CuadrillaMisionesPage.test.tsx:197–247` verifica que al pulsar **"Ver Misión Asignada"** se invoca `router.push('/cuadrilla/misiones/mis-cuad-99')` (`4/4` tests en verde).

---

### `BUG-H42-PWA-04` — Aserción evasiva `as never` en llamada OpenAPI y desalineación documental del contrato H42 en `docs/`
- **Severidad:** **Media** (Contrato OpenAPI / Tipado Estricto / Documentación Técnica y QA)
- **Estado:** **CORREGIDO** *(Verificado en Re-Test `05/12/2026`)*
- **Archivos afectados:** `src/services/misionesService.ts` (`L261–269`), `docs/api/contratos-terreno.md` (`L72`, `L275–325`), `docs/qa/matrices/matriz-pruebas-terreno.md` (`L26`, `L38–40`)
- **Evidencia de Resolución (Re-Test `05/12/2026`):**
  1. `reportarLlegadaCuadrilla` pasa explícitamente `params: { path: { id: misionId }, header: { authorization: ... } }` sin `as never` (`0` ocurrencias de `as never` en `misionesService.ts` y `useConnectivity.ts`; `npx tsc --noEmit` termina con exit `0`).
  2. `docs/api/contratos-terreno.md` corrige la tabla en la línea `72` a `(`latitud`, `longitud`, `observaciones?`)` e incorpora la subsección `2.2.b Reporte de Llegada a Terreno por Delegado de Cuadrilla (H42)` (`L275–325`) documentando payload, respuesta `201 Created`, errores HTTP, evento WebSocket `mision:hito_registrado` y manejo offline.
  3. `docs/qa/matrices/matriz-pruebas-terreno.md` actualiza el caso `TC-13` (`L26`) y las métricas globales a `73` suites y `485` pruebas unitarias/integración (`L38–40`).

---

### `BUG-H42-PWA-05` — Bajo contraste cromático en botón `"Llegada a Terreno"`, altura táctil insuficiente en botón de contingencia y asimetría de layout
- **Severidad:** **Media** (Accesibilidad WCAG AA / Ergonomía de Terreno `AGENTS.md §2`)
- **Estado:** **CORREGIDO** *(Verificado en Re-Test `05/12/2026`)*
- **Archivos afectados:** `src/app/(terreno)/cuadrilla/misiones/[id]/CuadrillaDetailPage.module.css` (`L28–34`, `L52–55`), `src/app/(terreno)/layout.tsx` (`L13–16`)
- **Evidencia de Resolución (Re-Test `05/12/2026`):**
  1. `.arrivalButton` (`CuadrillaDetailPage.module.css:28–34`) removió `color: var(--color-white) !important`, heredando `#24272B` sobre `#4FAE9B` desde `Button.module.css` (contraste `5.61:1 >= 4.5:1` WCAG AA).
  2. `.contingencyButton` (`L52–55`) elevó `min-height` a `48px`, cumpliendo el estándar táctil de terreno (`AGENTS.md §2`).
  3. `RUTAS_ANCHO_COMPLETO` en `src/app/(terreno)/layout.tsx:13–16` incorpora `/^\/cuadrilla\/misiones\/[^/]+\/?$/`, homologando el ancho completo en móvil entre Patrulla Verificadora y Delegado de Cuadrilla.

---

### `BUG-H42-PWA-06` — Cobertura insuficiente de pruebas automatizadas para Geolocation API, RBAC/offline H42 y brecha en fallback de `socketClient.ts` / reconciliación de Cuadrilla
- **Severidad:** **Media** (Aseguramiento de Calidad / Cobertura de Pruebas / Tiempo Real)
- **Estado:** **CORREGIDO** *(Verificado en Re-Test `05/12/2026`)*
- **Archivos afectados:** `src/services/__tests__/misionesService.test.ts` (`L769–844`), `src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx` (`L764–884`), `src/lib/socket/socketClient.ts` (`L12–23`), `src/context/NotificacionesTerrenoContext.tsx` (`L76–83`)
- **Evidencia de Resolución (Re-Test `05/12/2026`):**
  1. `misionesService.test.ts:769–844` agrega el bloque `obtenerCoordenadasGps (H42 — BUG-H42-PWA-06)` con `5` pruebas unitarias (alta precisión exitosa, denegación `code === 1` sin fallback, fallback automático `enableHighAccuracy: false` ante `TIMEOUT` `code === 3`, `POSICION_NO_DISPONIBLE` `code === 2` y ausencia de soporte).
  2. `CuadrillaDetailPage.test.tsx:764–884` incorpora `3` pruebas de componente para H42: ocultamiento del botón sin permiso `misiones:terreno:ejecutar`, flujo offline con toast de advertencia y limpieza tras `sgrai:outbox-synced`, y manejo UI de errores `403`/`409`.
  3. `resolveSocketUrl()` en `socketClient.ts:12–23` prioriza `window.location.origin` antes de `'http://localhost:4001'` (validado en `socketClient.test.ts`, `4/4` pruebas). `reconciliarMisiones()` en `NotificacionesTerrenoContext.tsx:76–83` maneja explícitamente el rol de cuadrilla emitiendo `sgrai:mision_actualizada` y documentando la restricción de `/api/terreno/misiones/pendientes` para patrulla.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H42-PWA-07` | Marcadores de conflicto Git sin resolver en `MisionDetailLayout.module.css` rompen `npm run build` | Build / Regresión Merge | Sistema / CSS | Crítica | Rama `feature/H42-reporte-llegada-cuadrilla` tras integrar `origin/develop` | Archivo `src/components/misiones/MisionDetailLayout.module.css` (`L160–543`) y `npm run build` | Hoja CSS válida libre de marcadores Git, preservando clases compartidas y build productivo exitoso (`exit 0`) | `6` bloques con marcadores de conflicto (`L160–543`); `npm run build` falla con `PostCSSSyntaxError: Unknown word origin/develop` en línea `166` | ABIERTO | 05/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-01` | Regresión de estado terminal `COMPLETADA` en `409`, sobrescritura de `fechaInicio` en `201` y encolamiento indebido en `422` en `reportarLlegadaCuadrilla` | Funcional / Regla ICS | Servicios | Alta | Misión aceptada (`fechaInicio` previa) o en estado terminal `COMPLETADA`; respuestas HTTP `201`, `409` y `422` | `POST /api/misiones/{id}/llegada` con `409 ("...estado COMPLETADA")`, `201 (registradoEn)` o `422` | `409` terminal lanza `MisionServiceError(409)` sin pasar a `EN_CURSO`; `201` conserva `misionBase.fechaInicio`; `422` lanza error sin encolar | Lista positiva `409` aplicada, `fechaInicio` previa conservada y `422` rechazado sin encolar; `3` pruebas aprobadas en `misionesService.test.ts` | CORREGIDO | 02/12/2026 20:40 | 05/12/2026 20:40 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-02` | Pérdida de `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity` | Offline-First / Persistencia | Servicios / Hooks | Alta | Misión `EN_CURSO` con `REPORTAR_LLEGADA` pendiente en `outbox` y `sincronizacionPendiente: true` | `GET /api/misiones/{id}` (`estado: EN_CURSO` sin hito `LLEGADA_TERRENO`); drenado `RECHAZAR_MISION` con `403`/`409` | `obtenerDetalleMision` preserva `sincronizacionPendiente: true` hasta sincronizar llegada; `useConnectivity` sin bloque duplicado | `obtenerDetalleMision` evalúa `tieneLlegadaLocalPendiente` manteniendo `sincronizacionPendiente: true`; bloque duplicado eliminado en `useConnectivity.ts` | CORREGIDO | 02/12/2026 20:40 | 05/12/2026 20:40 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-03` | Error HTTP `404` por doble prefijo `/terreno/terreno/` en `NuevaMisionBanner` desde bandeja `/cuadrilla/misiones` | Funcional / Navegación | Integración / Componentes | Alta | `next.config.ts` con `basePath: "/terreno"` y alerta `mision:asignada` en `CuadrillaMisionesPage` | `urlDetalle` en `CuadrillaMisionesPage.tsx:167` y prueba `BUG-INT-PWA-10` en `CuadrillaMisionesPage.test.tsx` | `urlDetalle` debe ser ruta relativa `/cuadrilla/misiones/{id}` para evitar doble prefijo `basePath` | Corregido a `/cuadrilla/misiones/${ultimaMisionAsignada.misionId}`; `CuadrillaMisionesPage.test.tsx` (`4/4`) valida navegación relativa | CORREGIDO | 02/12/2026 20:43 | 05/12/2026 20:40 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-04` | Uso de `as never` en `apiClient.POST('/api/misiones/{id}/llegada')` y desalineación de contrato/métricas en `docs/` | Contrato OpenAPI / Documental | Estática / Documentación | Media | Archivo `src/services/misionesService.ts`, `api-generated.d.ts`, `contratos-terreno.md` y `matriz-pruebas-terreno.md` | Búsqueda de `as never`, `L261–269` de `misionesService.ts`, `L72, 275–325` de `contratos-terreno.md` y `matriz-pruebas-terreno.md` | Tipado estricto sin `as never`; documentación refleja `{ latitud, longitud, observaciones? }` y métricas reales | `0` hallazgos `as never` (`tsc` exit `0`); subsección H42 incorporada en `contratos-terreno.md` y matriz actualizada (`73` / `485`) | CORREGIDO | 02/12/2026 20:41 | 05/12/2026 20:40 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-05` | Bajo contraste (`2.67:1`) en `.arrivalButton`, botón de contingencia `< 48px` (`44px`) y exclusión de ancho completo en `TerrenoLayout` | UI / Accesibilidad / Ergonomía | Estática / CSS | Media | Hojas CSS `CuadrillaDetailPage.module.css` y `src/app/(terreno)/layout.tsx` | `.arrivalButton` (L28–34), `.contingencyButton` (L52–55) y `RUTAS_ANCHO_COMPLETO` (`layout.tsx:13–16`) | Contraste $\ge 4.5:1$ (WCAG AA), botones de acción $\ge 48\text{px}$ y layout homologado entre patrulla y cuadrilla | `.arrivalButton` restaura `#24272B` sobre `#4FAE9B` (`5.61:1`); `.contingencyButton` en `48px`; ruta cuadrilla incluida en `layout.tsx` | CORREGIDO | 02/12/2026 20:41 | 05/12/2026 20:40 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `BUG-H42-PWA-06` | Cobertura ausente de `obtenerCoordenadasGps`, RBAC/offline H42 en `CuadrillaDetailPage.test.tsx` y fallback `localhost:3001` en `socketClient.ts` | Cobertura / Tiempo Real | Unitaria / Integración | Media | Suites `misionesService.test.ts`, `CuadrillaDetailPage.test.tsx`, `socketClient.ts` y `NotificacionesTerrenoContext.tsx` | Bloques `obtenerCoordenadasGps` (`L769–844`), H42 UI (`L764–884`), `socketClient.ts:12–23` y `reconciliarMisiones()` | Cobertura explícita de éxito/errores GPS, RBAC/offline/errores H42 en UI, origen dinámico en socket y reconciliación cuadrilla | `5` tests GPS y `3` tests UI agregados en verde; `socketClient.ts` usa `window.location.origin`; reconciliación de cuadrilla implementada | CORREGIDO | 02/12/2026 20:42 | 05/12/2026 20:40 | fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas |
| `CP-H42-PWA-01` | Prioridad de flujo H40 sobre H42: ocultar `"Llegada a Terreno"` mientras la misión está `DESPACHADA` y mostrar `"Aceptar Asignación"` | Funcional / UI (CA-1) | Componentes | Alta | Usuario `DELEGADO_CUADRILLA` con permiso `misiones:terreno:ejecutar`, `unidadActiva: true` y misión `DESPACHADA` | `CuadrillaMisionDetailPage` renderizada con `mockMisionDespachada` (`estado: 'DESPACHADA'`) | Se muestra `"Aceptar Asignación"` y `"Rechazar Misión"`; el botón `"Llegada a Terreno"` permanece oculto hasta aceptar | Verificado en `CuadrillaDetailPage.test.tsx` (`25/25` passed en Re-Test): `"Aceptar Asignación"` presente y `"Llegada a Terreno"` ausente | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts |
| `CP-H42-PWA-02` | Habilitación del botón destacado `"Llegada a Terreno"` tras aceptar la asignación (estado `EN_CURSO` sin arribo previo) | Funcional / UI (CA-1) | Componentes | Crítica | Misión en estado `EN_CURSO` sin `fechaLlegada` ni `datosAdicionales.hitoLlegada`, `unidadActiva: true` y permiso `misiones:terreno:ejecutar` | `mockMisionEnCursoSinLlegada` (`estado: 'EN_CURSO'`, `fechaLlegada: null`) | Renderiza tarjeta `"Confirmación de arribo"` con botón destacado `"Llegada a Terreno"` | Verificado en `CuadrillaDetailPage.test.tsx` (`25/25` passed en Re-Test) | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-03` | Ocultamiento de `"Llegada a Terreno"` y modo `"Solo lectura"` en misiones `COMPLETADA`, `RECHAZADA` o con cuadrilla desactivada | Seguridad / Regla Negocio | Componentes | Alta | Misión en estado `COMPLETADA` o unidad desactivada (`unidadActiva: false`) | `mockMisionCompletada` (`estado: 'COMPLETADA'`) | No renderiza `"Llegada a Terreno"` y muestra aviso `"Solo lectura"` | Verificado en `CuadrillaDetailPage.test.tsx` (`25/25` passed en Re-Test) | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-04` | Invocación online a `POST /api/misiones/{id}/llegada` con respuesta `201 Created`, toast y transición a `"En Trabajos de Terreno"` | Funcional / Integración (CA-2, CA-3) | Servicios / Componentes | Crítica | `navigator.onLine = true`, misión `EN_CURSO` y coordenadas válidas `{ latitud: -39.81422, longitud: -73.24591 }` | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y clic en `"Llegada a Terreno"` | Envía `POST` a `/api/misiones/{id}/llegada`, persiste `estado: 'EN_CURSO'` y `fechaLlegada`, emite toast `"Llegada registrada"` y muestra `"En Trabajos de Terreno"` | `misionesService.test.ts` (`60/60`) y `CuadrillaDetailPage.test.tsx` (`25/25`) aprueban flujo online en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-05` | Validación estricta de rangos WGS84 (`[-90, 90]` / `[-180, 180]`) y sanitización de `observaciones` en `validarPayloadLlegadaMision` | Validación / Negativa | Unitaria | Alta | Función `validarPayloadLlegadaMision` importada desde `src/services/misionesService.ts` | Válido `{ latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }`; inválidos `latitud: -95`, `longitud: 200` | Acepta coordenadas válidas recortando `observaciones`; lanza `MisionServiceError(400)` ante latitud/longitud fuera de rango | `misionesService.test.ts` aprueba `3/3` pruebas de `validarPayloadLlegadaMision` en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-06` | Manejo de error `GeolocationError` (permiso denegado / timeout / indisponibilidad) y flujo de contingencia con ubicación georreferenciada de la misión | Hardware / Resiliencia (CA-2) | Componentes / Servicios | Alta | Misión `EN_CURSO` con `coordenadas: { lat: -39.81422, lng: -73.24591 }` y fallo GPS (`PERMISO_DENEGADO`) | Mocks de `navigator.geolocation.getCurrentPosition` y clic en botón de contingencia | Muestra alerta `role="alert"`, ejecuta fallback en timeout y habilita `"Registrar llegada con ubicación de la misión"` | Verificado en `CuadrillaDetailPage.test.tsx` y `5/5` pruebas `obtenerCoordenadasGps` en `misionesService.test.ts` en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42) |
| `CP-H42-PWA-07` | Manejo idempotente de `409 Conflict` cuando la llegada ya había sido reportada previamente en el servidor | Concurrencia / Idempotencia | Servicios | Alta | Misión reportada doblemente; API responde `409` con `"La llegada a terreno ya fue reportada"` | `response: { status: 409 }`, `error: { message: 'La llegada a terreno ya fue reportada' }` | Retorna `yaReportadaPreviamente: true`, `enColaOffline: false`, estado `EN_CURSO` y persiste localmente sin error bloqueante | Verificado en `misionesService.test.ts` (`60/60` passed en Re-Test) | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-08` | Rechazo explícito ante `403 Forbidden` sin encolar mutación en `outbox` | Seguridad / RBAC (CA-7) | Servicios / Componentes | Crítica | Usuario sin permiso `misiones:terreno:ejecutar` o no delegado de la cuadrilla; API responde `403` | `response: { status: 403 }`, `error: { message: 'No es el delegado asignado' }` y renderizado sin permiso | Lanza `MisionServiceError(403)` sin guardar estado optimista ni encolar `REPORTAR_LLEGADA`; oculta botón en UI | Verificado en `misionesService.test.ts` y `CuadrillaDetailPage.test.tsx` (`permisoEjecutar: false`) en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-09` | Persistencia optimista en IndexedDB y encolamiento `REPORTAR_LLEGADA` en `outbox` sin cobertura celular (`navigator.onLine === false`) | Offline-First / Persistencia | Servicios / Componentes | Crítica | Dispositivo sin señal (`navigator.onLine = false`) y coordenadas capturadas | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y flujo offline UI con `onLine = false` | Guarda localmente `estado: 'EN_CURSO'`, `sincronizacionPendiente: true` y encola `{ tipo: 'REPORTAR_LLEGADA', metodo: 'POST' }` | Verificado en `misionesService.test.ts` y `CuadrillaDetailPage.test.tsx` en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-10` | Drenado automático de acción `REPORTAR_LLEGADA` desde `outbox` al reconectar, limpiando `sincronizacionPendiente` | Offline-First / Sincronización | Hooks / IndexedDB | Crítica | Acción `REPORTAR_LLEGADA` en `outbox` y misión local con `sincronizacionPendiente: true` | `POST /api/misiones/mis-cuad-42/llegada` mockeado con `201` y `registradoEn: '2026-11-22T14:20:00Z'` | Transmite `POST`, actualiza `fechaLlegada` con `registradoEn`, limpia `sincronizacionPendiente: false` y elimina la acción de `outbox` | Verificado en `useConnectivity.test.ts` (`20/20`) y `offlineQueue.test.ts` (`15/15`) en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-11` | Mapeo de hito `LLEGADA_TERRENO` desde `GET /api/misiones/{id}` y renderizado destacado en `MisionBitacoraTimeline` | Integración / UI (CA-4, CA-6) | Servicios / Componentes | Alta | Respuesta `GET /api/misiones/{id}` con hito `LLEGADA_TERRENO` en `bitacoraTiempos` | Hito `{ hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }` | `obtenerDetalleMision` extrae `fechaLlegada`; `MisionBitacoraTimeline` destaca `"Llegada a Terreno"` con coordenadas y responsable | Verificado en `misionesService.test.ts` (`60/60`) y `MisionDetalleShared.test.tsx` (`7/7`) en Re-Test | APROBADO | 02/12/2026 20:39 | 05/12/2026 20:40 | feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla |
| `CP-H42-PWA-12` | Protección perimetral en `src/proxy.ts` (redirección a `/terreno/login` sin cookie vs `200 OK` con cookie en `/cuadrilla/misiones/[id]`) | Seguridad / Perímetro | Sistema / HTTP | Alta | Servidor Next.js productivo compilado tras últimos cambios de `next.config.ts` | `GET /terreno/cuadrilla/misiones/70000000-...-0001` sin cookie vs con cookie `sgrai_auth_token` | `307 Temporary Redirect` hacia `/terreno/login?returnUrl=...` sin cookie; `200 OK` con cookie | Aprobado en auditoría inicial (`02/12/2026`); re-ejecución HTTP en Re-Test bloqueada por fallo de `npm run build` (`BUG-H42-PWA-07`) | BLOQUEADO | 02/12/2026 20:43 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H42-PWA-13` | Compilación TypeScript (`tsc --noEmit`), empaquetado productivo Next.js (`npm run build`) y análisis ESLint (`npm run lint`) | Estática / Compilación | Sistema | Alta | Rama `feature/H42-reporte-llegada-cuadrilla` con dependencias instaladas | Comandos `npx tsc --noEmit`, `npm run lint`, `npm run build` | Exit code `0` en las tres herramientas, `0` errores ESLint y artefacto productivo generado | `tsc` (`0` errores) y `lint` (`0` errores) exitosos; `npm run build` FALLIDO (`exit 1`) por marcadores Git en `MisionDetailLayout.module.css:166` (`BUG-H42-PWA-07`) | FALLIDO | 02/12/2026 20:40 | 05/12/2026 20:40 | Pendiente (Rechazado en Code Review) |
| `CP-H42-PWA-14` | Verificación de diseño plano (`0px`), iconografía exclusiva `lucide-react` (`0` emojis) y tipografía Noto Sans auto-alojada (`next/font/local`) | UI / Estándar Visual | Estática / CSS | Media | Código fuente en `src/`, `layout.tsx`, `tokens.css` y `CuadrillaDetailPage.module.css` | Búsqueda regex de emojis, `next/font/google` y `border-radius` | `0` emojis en `src/`, `0` imports de `next/font/google`, esquinas rectas `0px` | Verificado en Re-Test: `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`, `border-radius: 0` | APROBADO | 02/12/2026 20:40 | 05/12/2026 20:40 | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-15` | Verificación de infraestructura PWA: headers de `public/sw.js` (`Service-Worker-Allowed: /terreno`) y `manifest.webmanifest` | Infraestructura PWA | Sistema / HTTP | Media | Servidor Next.js productivo compilado tras últimos cambios de `next.config.ts` | `GET /terreno/sw.js` y `GET /terreno/manifest.webmanifest` | `sw.js` con `Service-Worker-Allowed: /terreno` y `Cache-Control: no-cache`; `manifest` válido en `es-CL` | Aprobado en auditoría inicial (`02/12/2026`); re-ejecución HTTP en Re-Test bloqueada por fallo de `npm run build` (`BUG-H42-PWA-07`) | BLOQUEADO | 02/12/2026 20:43 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H42-PWA-16` | Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (`AGENTS.md §5`) | Documentación | Documental | Media | Archivo `docs/manuals/H42-reporte-llegada-cuadrilla.md` | Revisión estructural frente a `AGENTS.md §5` y textos reales de UI | Incluye propósito, permisos GPS (`Permitir mientras la app está en uso`), contingencia, pasos UI y sección `Comportamiento sin Conexión` | Manual de `65` líneas verificado vigente en Re-Test y alineado con `CuadrillaMisionDetailPage` y `ConnectionStatusBadge` | APROBADO | 02/12/2026 20:38 | 05/12/2026 20:40 | docs(cuadrilla): agregar manual H40 y actualizar manual H42, contratos API, componentes y matriz QA |

---

## 4. Bloque TSV Consolidado (Exportable a Hoja de Cálculo)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H42-PWA-07	Marcadores de conflicto Git sin resolver en MisionDetailLayout.module.css rompen npm run build	Build / Regresión Merge	Sistema / CSS	Crítica	Rama feature/H42-reporte-llegada-cuadrilla tras integrar origin/develop	Archivo src/components/misiones/MisionDetailLayout.module.css (L160-543) y npm run build	Hoja CSS válida libre de marcadores Git, preservando clases compartidas y build productivo exitoso (exit 0)	6 bloques con marcadores de conflicto (L160-543); npm run build falla con PostCSSSyntaxError: Unknown word origin/develop en línea 166	ABIERTO	05/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-01	Regresión de estado terminal COMPLETADA en 409, sobrescritura de fechaInicio en 201 y encolamiento indebido en 422 en reportarLlegadaCuadrilla	Funcional / Regla ICS	Servicios	Alta	Misión aceptada (fechaInicio previa) o en estado terminal COMPLETADA; respuestas HTTP 201, 409 y 422	POST /api/misiones/{id}/llegada con 409 ("...estado COMPLETADA"), 201 (registradoEn) o 422	409 terminal lanza MisionServiceError(409) sin pasar a EN_CURSO; 201 conserva misionBase.fechaInicio; 422 lanza error sin encolar	Lista positiva 409 aplicada, fechaInicio previa conservada y 422 rechazado sin encolar; 3 pruebas aprobadas en misionesService.test.ts	CORREGIDO	02/12/2026 20:40	05/12/2026 20:40	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-02	Pérdida de sincronizacionPendiente en obtenerDetalleMision tras llegada offline y bloque duplicado RECHAZAR_MISION en useConnectivity	Offline-First / Persistencia	Servicios / Hooks	Alta	Misión EN_CURSO con REPORTAR_LLEGADA pendiente en outbox y sincronizacionPendiente: true	GET /api/misiones/{id} (estado: EN_CURSO sin hito LLEGADA_TERRENO); drenado RECHAZAR_MISION con 403/409	obtenerDetalleMision preserva sincronizacionPendiente: true hasta sincronizar llegada; useConnectivity sin bloque duplicado	obtenerDetalleMision evalúa tieneLlegadaLocalPendiente manteniendo sincronizacionPendiente: true; bloque duplicado eliminado en useConnectivity.ts	CORREGIDO	02/12/2026 20:40	05/12/2026 20:40	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-03	Error HTTP 404 por doble prefijo /terreno/terreno/ en NuevaMisionBanner desde bandeja /cuadrilla/misiones	Funcional / Navegación	Integración / Componentes	Alta	next.config.ts con basePath: "/terreno" y alerta mision:asignada en CuadrillaMisionesPage	urlDetalle en CuadrillaMisionesPage.tsx:167 y prueba BUG-INT-PWA-10 en CuadrillaMisionesPage.test.tsx	urlDetalle debe ser ruta relativa /cuadrilla/misiones/{id} para evitar doble prefijo basePath	Corregido a /cuadrilla/misiones/${ultimaMisionAsignada.misionId}; CuadrillaMisionesPage.test.tsx (4/4) valida navegación relativa	CORREGIDO	02/12/2026 20:43	05/12/2026 20:40	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-04	Uso de as never en apiClient.POST('/api/misiones/{id}/llegada') y desalineación de contrato/métricas en docs/	Contrato OpenAPI / Documental	Estática / Documentación	Media	Archivo src/services/misionesService.ts, api-generated.d.ts, contratos-terreno.md y matriz-pruebas-terreno.md	Búsqueda de as never, L261-269 de misionesService.ts, L72, 275-325 de contratos-terreno.md y matriz-pruebas-terreno.md	Tipado estricto sin as never; documentación refleja { latitud, longitud, observaciones? } y métricas reales	0 hallazgos as never (tsc exit 0); subsección H42 incorporada en contratos-terreno.md y matriz actualizada (73 / 485)	CORREGIDO	02/12/2026 20:41	05/12/2026 20:40	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-05	Bajo contraste (2.67:1) en .arrivalButton, botón de contingencia < 48px (44px) y exclusión de ancho completo en TerrenoLayout	UI / Accesibilidad / Ergonomía	Estática / CSS	Media	Hojas CSS CuadrillaDetailPage.module.css y src/app/(terreno)/layout.tsx	.arrivalButton (L28-34), .contingencyButton (L52-55) y RUTAS_ANCHO_COMPLETO (layout.tsx:13-16)	Contraste >= 4.5:1 (WCAG AA), botones de acción >= 48px y layout homologado entre patrulla y cuadrilla	.arrivalButton restaura #24272B sobre #4FAE9B (5.61:1); .contingencyButton en 48px; ruta cuadrilla incluida en layout.tsx	CORREGIDO	02/12/2026 20:41	05/12/2026 20:40	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
BUG-H42-PWA-06	Cobertura ausente de obtenerCoordenadasGps, RBAC/offline H42 en CuadrillaDetailPage.test.tsx y fallback localhost:3001 en socketClient.ts	Cobertura / Tiempo Real	Unitaria / Integración	Media	Suites misionesService.test.ts, CuadrillaDetailPage.test.tsx, socketClient.ts y NotificacionesTerrenoContext.tsx	Bloques obtenerCoordenadasGps (L769-844), H42 UI (L764-884), socketClient.ts:12-23 y reconciliarMisiones()	Cobertura explícita de éxito/errores GPS, RBAC/offline/errores H42 en UI, origen dinámico en socket y reconciliación cuadrilla	5 tests GPS y 3 tests UI agregados en verde; socketClient.ts usa window.location.origin; reconciliación de cuadrilla implementada	CORREGIDO	02/12/2026 20:42	05/12/2026 20:40	fix(cuadrilla): resolver defectos QA de HU-42 en offline, rutas, estilos y pruebas
CP-H42-PWA-01	Prioridad de flujo H40 sobre H42: ocultar "Llegada a Terreno" mientras la misión está DESPACHADA y mostrar "Aceptar Asignación"	Funcional / UI (CA-1)	Componentes	Alta	Usuario DELEGADO_CUADRILLA con permiso misiones:terreno:ejecutar, unidadActiva: true y misión DESPACHADA	CuadrillaMisionDetailPage renderizada con mockMisionDespachada (estado: 'DESPACHADA')	Se muestra "Aceptar Asignación" y "Rechazar Misión"; el botón "Llegada a Terreno" permanece oculto hasta aceptar	Verificado en CuadrillaDetailPage.test.tsx (25/25 passed en Re-Test): "Aceptar Asignación" presente y "Llegada a Terreno" ausente	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts
CP-H42-PWA-02	Habilitación del botón destacado "Llegada a Terreno" tras aceptar la asignación (estado EN_CURSO sin arribo previo)	Funcional / UI (CA-1)	Componentes	Crítica	Misión en estado EN_CURSO sin fechaLlegada ni datosAdicionales.hitoLlegada, unidadActiva: true y permiso misiones:terreno:ejecutar	mockMisionEnCursoSinLlegada (estado: 'EN_CURSO', fechaLlegada: null)	Renderiza tarjeta "Confirmación de arribo" con botón destacado "Llegada a Terreno"	Verificado en CuadrillaDetailPage.test.tsx (25/25 passed en Re-Test)	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-03	Ocultamiento de "Llegada a Terreno" y modo "Solo lectura" en misiones COMPLETADA, RECHAZADA o con cuadrilla desactivada	Seguridad / Regla Negocio	Componentes	Alta	Misión en estado COMPLETADA o unidad desactivada (unidadActiva: false)	mockMisionCompletada (estado: 'COMPLETADA')	No renderiza "Llegada a Terreno" y muestra aviso "Solo lectura"	Verificado en CuadrillaDetailPage.test.tsx (25/25 passed en Re-Test)	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-04	Invocación online a POST /api/misiones/{id}/llegada con respuesta 201 Created, toast y transición a "En Trabajos de Terreno"	Funcional / Integración (CA-2, CA-3)	Servicios / Componentes	Crítica	navigator.onLine = true, misión EN_CURSO y coordenadas válidas { latitud: -39.81422, longitud: -73.24591 }	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y clic en "Llegada a Terreno"	Envía POST a /api/misiones/{id}/llegada, persiste estado: 'EN_CURSO' y fechaLlegada, emite toast "Llegada registrada" y muestra "En Trabajos de Terreno"	misionesService.test.ts (60/60) y CuadrillaDetailPage.test.tsx (25/25) aprueban flujo online en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-05	Validación estricta de rangos WGS84 ([-90, 90] / [-180, 180]) y sanitización de observaciones en validarPayloadLlegadaMision	Validación / Negativa	Unitaria	Alta	Función validarPayloadLlegadaMision importada desde src/services/misionesService.ts	Válido { latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }; inválidos latitud: -95, longitud: 200	Acepta coordenadas válidas recortando observaciones; lanza MisionServiceError(400) ante latitud/longitud fuera de rango	misionesService.test.ts aprueba 3/3 pruebas de validarPayloadLlegadaMision en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-06	Manejo de error GeolocationError (permiso denegado / timeout / indisponibilidad) y flujo de contingencia con ubicación georreferenciada de la misión	Hardware / Resiliencia (CA-2)	Componentes / Servicios	Alta	Misión EN_CURSO con coordenadas: { lat: -39.81422, lng: -73.24591 } y fallo GPS (PERMISO_DENEGADO)	Mocks de navigator.geolocation.getCurrentPosition y clic en botón de contingencia	Muestra alerta role="alert", ejecuta fallback en timeout y habilita "Registrar llegada con ubicación de la misión"	Verificado en CuadrillaDetailPage.test.tsx y 5/5 pruebas obtenerCoordenadasGps en misionesService.test.ts en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42)
CP-H42-PWA-07	Manejo idempotente de 409 Conflict cuando la llegada ya había sido reportada previamente en el servidor	Concurrencia / Idempotencia	Servicios	Alta	Misión reportada doblemente; API responde 409 con "La llegada a terreno ya fue reportada"	response: { status: 409 }, error: { message: 'La llegada a terreno ya fue reportada' }	Retorna yaReportadaPreviamente: true, enColaOffline: false, estado EN_CURSO y persiste localmente sin error bloqueante	Verificado en misionesService.test.ts (60/60 passed en Re-Test)	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-08	Rechazo explícito ante 403 Forbidden sin encolar mutación en outbox	Seguridad / RBAC (CA-7)	Servicios / Componentes	Crítica	Usuario sin permiso misiones:terreno:ejecutar o no delegado de la cuadrilla; API responde 403	response: { status: 403 }, error: { message: 'No es el delegado asignado' } y renderizado sin permiso	Lanza MisionServiceError(403) sin guardar estado optimista ni encolar REPORTAR_LLEGADA; oculta botón en UI	Verificado en misionesService.test.ts y CuadrillaDetailPage.test.tsx (permisoEjecutar: false) en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-09	Persistencia optimista en IndexedDB y encolamiento REPORTAR_LLEGADA en outbox sin cobertura celular (navigator.onLine === false)	Offline-First / Persistencia	Servicios / Componentes	Crítica	Dispositivo sin señal (navigator.onLine = false) y coordenadas capturadas	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y flujo offline UI con onLine = false	Guarda localmente estado: 'EN_CURSO', sincronizacionPendiente: true y encola { tipo: 'REPORTAR_LLEGADA', metodo: 'POST' }	Verificado en misionesService.test.ts y CuadrillaDetailPage.test.tsx en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-10	Drenado automático de acción REPORTAR_LLEGADA desde outbox al reconectar, limpiando sincronizacionPendiente	Offline-First / Sincronización	Hooks / IndexedDB	Crítica	Acción REPORTAR_LLEGADA en outbox y misión local con sincronizacionPendiente: true	POST /api/misiones/mis-cuad-42/llegada mockeado con 201 y registradoEn: '2026-11-22T14:20:00Z'	Transmite POST, actualiza fechaLlegada con registradoEn, limpia sincronizacionPendiente: false y elimina la acción de outbox	Verificado en useConnectivity.test.ts (20/20) y offlineQueue.test.ts (15/15) en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-11	Mapeo de hito LLEGADA_TERRENO desde GET /api/misiones/{id} y renderizado destacado en MisionBitacoraTimeline	Integración / UI (CA-4, CA-6)	Servicios / Componentes	Alta	Respuesta GET /api/misiones/{id} con hito LLEGADA_TERRENO en bitacoraTiempos	Hito { hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }	obtenerDetalleMision extrae fechaLlegada; MisionBitacoraTimeline destaca "Llegada a Terreno" con coordenadas y responsable	Verificado en misionesService.test.ts (60/60) y MisionDetalleShared.test.tsx (7/7) en Re-Test	APROBADO	02/12/2026 20:39	05/12/2026 20:40	feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla
CP-H42-PWA-12	Protección perimetral en src/proxy.ts (redirección a /terreno/login sin cookie vs 200 OK con cookie en /cuadrilla/misiones/[id])	Seguridad / Perímetro	Sistema / HTTP	Alta	Servidor Next.js productivo compilado tras últimos cambios de next.config.ts	GET /terreno/cuadrilla/misiones/70000000-...-0001 sin cookie vs con cookie sgrai_auth_token	307 Temporary Redirect hacia /terreno/login?returnUrl=... sin cookie; 200 OK con cookie	Aprobado en auditoría inicial (02/12/2026); re-ejecución HTTP en Re-Test bloqueada por fallo de npm run build (BUG-H42-PWA-07)	BLOQUEADO	02/12/2026 20:43	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H42-PWA-13	Compilación TypeScript (tsc --noEmit), empaquetado productivo Next.js (npm run build) y análisis ESLint (npm run lint)	Estática / Compilación	Sistema	Alta	Rama feature/H42-reporte-llegada-cuadrilla con dependencias instaladas	Comandos npx tsc --noEmit, npm run lint, npm run build	Exit code 0 en las tres herramientas, 0 errores ESLint y artefacto productivo generado	tsc (0 errores) y lint (0 errores) exitosos; npm run build FALLIDO (exit 1) por marcadores Git en MisionDetailLayout.module.css:166 (BUG-H42-PWA-07)	FALLIDO	02/12/2026 20:40	05/12/2026 20:40	Pendiente (Rechazado en Code Review)
CP-H42-PWA-14	Verificación de diseño plano (0px), iconografía exclusiva lucide-react (0 emojis) y tipografía Noto Sans auto-alojada (next/font/local)	UI / Estándar Visual	Estática / CSS	Media	Código fuente en src/, layout.tsx, tokens.css y CuadrillaDetailPage.module.css	Búsqueda regex de emojis, next/font/google y border-radius	0 emojis en src/, 0 imports de next/font/google, esquinas rectas 0px	Verificado en Re-Test: EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts, border-radius: 0	APROBADO	02/12/2026 20:40	05/12/2026 20:40	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-15	Verificación de infraestructura PWA: headers de public/sw.js (Service-Worker-Allowed: /terreno) y manifest.webmanifest	Infraestructura PWA	Sistema / HTTP	Media	Servidor Next.js productivo compilado tras últimos cambios de next.config.ts	GET /terreno/sw.js y GET /terreno/manifest.webmanifest	sw.js con Service-Worker-Allowed: /terreno y Cache-Control: no-cache; manifest válido en es-CL	Aprobado en auditoría inicial (02/12/2026); re-ejecución HTTP en Re-Test bloqueada por fallo de npm run build (BUG-H42-PWA-07)	BLOQUEADO	02/12/2026 20:43	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H42-PWA-16	Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (AGENTS.md §5)	Documentación	Documental	Media	Archivo docs/manuals/H42-reporte-llegada-cuadrilla.md	Revisión estructural frente a AGENTS.md §5 y textos reales de UI	Incluye propósito, permisos GPS (Permitir mientras la app está en uso), contingencia, pasos UI y sección Comportamiento sin Conexión	Manual de 65 líneas verificado vigente en Re-Test y alineado con CuadrillaMisionDetailPage y ConnectionStatusBadge	APROBADO	02/12/2026 20:38	05/12/2026 20:40	docs(cuadrilla): agregar manual H40 y actualizar manual H42, contratos API, componentes y matriz QA
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable (Re-Test `05/12/2026`)

### 5.1 Suite completa y subconjunto dirigido de HU-42 (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada (`05/12/2026 20:40`):

```text
 Test Files  73 passed (73)
      Tests  485 passed (485)
   Start at  20:40:06
   Duration  13.18s (transform 5.83s, setup 15.85s, collect 30.33s, tests 32.71s, environment 77.14s, prepare 10.16s)
```

Ejecutar los `5` archivos directamente vinculados con HU-42:

```bash
npx vitest run \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx" \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/services/__tests__/offlineQueue.test.ts \
  src/components/misiones/__tests__/MisionDetalleShared.test.tsx
```

Salida observada (`05/12/2026 20:39`):

```text
 ✓ src/services/__tests__/offlineQueue.test.ts (15 tests) 46ms
 ✓ src/services/__tests__/misionesService.test.ts (60 tests) 79ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests) 197ms
 ✓ src/components/misiones/__tests__/MisionDetalleShared.test.tsx (7 tests) 398ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (25 tests) 1927ms

 Test Files  5 passed (5)
      Tests  127 passed (127)
   Start at  20:39:33
   Duration  4.61s (transform 1.90s, setup 1.16s, collect 3.37s, tests 2.65s, environment 4.25s, prepare 507ms)
```

### 5.2 Ejecución filtrada por nombre de bloque (`npm test -- -t "..."`)

```bash
npm test -- -t "Reporte de Llegada a Terreno"
npm test -- -t "reportarLlegadaCuadrilla"
npm test -- -t "validarPayloadLlegadaMision"
npm test -- -t "obtenerCoordenadasGps"
npm test -- -t "REPORTAR_LLEGADA"
```

Salidas observadas (`05/12/2026 20:40 - 20:41`):

- `-t "Reporte de Llegada a Terreno"`: `1 passed | 72 skipped (73)` test files, `7 passed | 478 skipped (485)` tests (`13.51s`).
- `-t "reportarLlegadaCuadrilla"`: `2 passed | 71 skipped (73)` test files, `11 passed | 474 skipped (485)` tests (`11.65s`).
- `-t "validarPayloadLlegadaMision"`: `1 passed | 72 skipped (73)` test files, `3 passed | 482 skipped (485)` tests (`13.37s`).
- `-t "obtenerCoordenadasGps"`: `1 passed | 72 skipped (73)` test files, `5 passed | 480 skipped (485)` tests (`11.43s`).
- `-t "REPORTAR_LLEGADA"`: `1 passed | 72 skipped (73)` test files, `1 passed | 484 skipped (485)` tests (`13.04s`).

### 5.3 Verificación de tipos TypeScript, ESLint y Build de producción

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Salidas observadas (`05/12/2026 20:39 - 20:40`):

- `npx tsc --noEmit`: exit code `0` (`0` errores).
- `npm run lint`: exit code `0` (`0` errores, `0` advertencias).
- `npm run build` (Next.js `16.3.4` Webpack): **FALLIDO (exit code `1`)** por defecto `BUG-H42-PWA-07`:

```text
Failed to compile.

./src/components/misiones/MisionDetailLayout.module.css:166:10
Syntax error: /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/components/misiones/MisionDetailLayout.module.css Unknown word origin/develop

  164 | /* --- Tarjeta de Acción en Misión Despachada (Aceptar / Rechazar) --- */
  165 | .actionCard {
> 166 | >>>>>>>> origin/develop:src/components/misiones/MisionDetailLayout.module.css
      |          ^
  167 |   background-color: var(--color-white, #FFFFFF);
  168 |   border: 1px solid var(--border-color-neutral, #DFE3E8);

> Build failed because of webpack errors
```

### 5.4 Verificaciones estáticas (conflictos Git, `next/font/google`, emojis y `as never`)

```bash
rg -n "^(<<<<<<<|=======|>>>>>>>)" src docs public
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "as never" src/services/misionesService.ts src/hooks/useConnectivity.ts || echo "OK: sin as never en misionesService/useConnectivity"
```

Salidas observadas (`05/12/2026 20:39 - 20:40`):

- Búsqueda de marcadores de conflicto Git: `src/components/misiones/MisionDetailLayout.module.css` líneas `160, 163, 166, 172, 173, 190, 207, 209, 211, 220, 221, 243, 443, 444, 482, 531, 542, 543` (`BUG-H42-PWA-07`).
- `OK: sin Google Fonts`
- `OK: sin as never en misionesService/useConnectivity` (`BUG-H42-PWA-04` resuelto).
- Escaneo regex de emojis Unicode en `src/`: `EMOJI_CHECK_DONE hits=0`.

### 5.5 Verificación HTTP en vivo contra servidor compilado y contratos `sgrai-api`

En la auditoría inicial (`02/12/2026 20:43`), la verificación HTTP en vivo con `npx next start -p 3002` confirmó protección de perímetro (`307` sin cookie vs `200 OK` con cookie `sgrai_auth_token` en `/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001`), headers de `public/sw.js` (`Service-Worker-Allowed: /terreno`) y `manifest.webmanifest`. Durante el Re-Test del `05/12/2026`, la re-ejecución sobre un compilado actualizado queda bloqueada hasta que se resuelva `BUG-H42-PWA-07` y `npm run build` finalice con éxito (`CP-H42-PWA-12`, `CP-H42-PWA-13` y `CP-H42-PWA-15`).

Comandos cURL de contrato para integración con `sgrai-api` (`http://localhost:4001`):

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
| **CA-1:** En la pantalla de misión activa de la PWA debe existir un botón destacado `'Llegada a Terreno'` | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `CuadrillaMisionesPage`) | Botón visible en `EN_CURSO` tras H40 (`CP-H42-PWA-01`, `CP-H42-PWA-02`); contraste `#24272B`/`#4FAE9B` (`5.61:1`), ancho completo y enlace `/cuadrilla/misiones/{id}` corregidos (`BUG-H42-PWA-03`, `BUG-H42-PWA-05`) | **Aprobado (Lógica/UI)** | `CP-H42-PWA-01` .. `03`, `BUG-H42-PWA-03`, `BUG-H42-PWA-05` |
| **CA-2:** Al presionar el botón, solicitar coordenadas GPS actuales mediante Geolocation API | `sgrai-pwa` (`misionesService.obtenerCoordenadasGps`) | Alta precisión, fallback en `TIMEOUT`, contingencia de `48px` y `5/5` pruebas unitarias GPS en verde (`BUG-H42-PWA-05`, `BUG-H42-PWA-06`) | **Aprobado (PWA)** | `CP-H42-PWA-05`, `CP-H42-PWA-06`, `BUG-H42-PWA-05`, `BUG-H42-PWA-06` |
| **CA-3:** Invocar `POST /api/misiones/{id}/llegada` enviando las coordenadas capturadas | `sgrai-pwa` (`reportarLlegadaCuadrilla`, `useConnectivity`, `obtenerDetalleMision`) | Petición tipada sin `as never`, preservación de `fechaInicio`, `409 COMPLETADA`/`422` y bandera `sincronizacionPendiente` corregidos (`BUG-H42-PWA-01`, `BUG-H42-PWA-02`, `BUG-H42-PWA-04`) | **Aprobado (PWA)** | `CP-H42-PWA-04`, `CP-H42-PWA-07`, `CP-H42-PWA-09`, `CP-H42-PWA-10`, `BUG-H42-PWA-01`, `BUG-H42-PWA-02`, `BUG-H42-PWA-04` |
| **CA-4:** Registrar hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, latitud, longitud y usuario | `sgrai-api` (persistencia DB) + `sgrai-pwa` (`obtenerDetalleMision`, `MisionBitacoraTimeline`) | Persistencia transaccional en PostgreSQL/PostGIS corresponde a `sgrai-api`; la PWA consume `201` y mapea `LLEGADA_TERRENO` en bitácora | **Aprobado (PWA)** | `CP-H42-PWA-04`, `CP-H42-PWA-11` |
| **CA-5:** Actualizar `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion` de miembros de cuadrilla | `sgrai-api` (transacción DB) + `sgrai-pwa` (lectura DTO `miembrosActualizados`) | Actualización de tabla `personal` ejecutada en `sgrai-api`; la PWA procesa `miembrosActualizados` desde la respuesta `201` | **Aprobado (PWA)** | `CP-H42-PWA-04` |
| **CA-6:** Emitir notificación WebSocket `mision:hito_registrado` impactando línea de tiempo del Encargado (H23) | `sgrai-api` (emisión) + `sgrai-web` (H23) + `sgrai-pwa` (sincronización local) | Emisión de `mision:hito_registrado` corresponde a `sgrai-api`/`sgrai-web`; `socketClient.ts` usa `window.location.origin` y `reconciliarMisiones()` cubre cuadrilla (`BUG-H42-PWA-06`) | **Aprobado (PWA)** | `CP-H42-PWA-11`, `BUG-H42-PWA-06` |
| **CA-7:** El endpoint debe requerir el permiso RBAC `misiones:terreno:ejecutar` | `sgrai-api` (RBAC backend) + `sgrai-pwa` (`CuadrillaMisionDetailPage`, `misionesService`) | `CuadrillaDetailPage.test.tsx` cubre `permisoEjecutar: false` en `EN_CURSO` y manejo de error `403`; `reportarLlegadaCuadrilla` rechaza `403` sin encolar | **Aprobado (PWA)** | `CP-H42-PWA-08`, `CP-H42-PWA-12`, `BUG-H42-PWA-06` |
| **Calidad, Build de Producción y Documentación (`AGENTS.md`)** | `sgrai-pwa` | `lint`, `tsc`, Noto Sans local, `0` emojis, manual H42, `contratos-terreno.md` y matriz QA aprobados; **build productivo `npm run build` bloqueado por conflicto Git sin resolver en `MisionDetailLayout.module.css`** | **Fallido / Bloqueado** | `CP-H42-PWA-12` .. `16`, `BUG-H42-PWA-07` |
