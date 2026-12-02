# Auditoría Técnica y Matriz de Casos de Prueba — HU-[42]: Reporte de Llegada a Terreno por Delegado de Cuadrilla (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H42-reporte-llegada-cuadrilla`  
**Historia de Usuario:** HU-[42] — Reporte de llegada a terreno del equipo capturando hora y coordenadas geográficas actuales  
**Desarrollador Asignado:** `MayraCarrillo`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `02/12/2026 20:45 -03:00`  
**Fecha y Hora de Ciclo Re-Test Final:** `(Pendiente)`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, ESLint 9, IndexedDB `idb` 8.0.2, `openapi-fetch` 0.17.0  
**Dictamen de Auditoría:** **OBSERVADO / NO APTO PARA INTEGRACIÓN EN `develop` (`6` defectos abiertos: `3` Altos, `3` Medios; `16` casos base aprobados de `22` casos totales)**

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

Durante la auditoría técnica inicial ejecutada el `02/12/2026` sobre la rama `feature/H42-reporte-llegada-cuadrilla`, la compilación estática (`npx tsc --noEmit`), el análisis ESLint (`npm run lint`), el empaquetado productivo (`npm run build`) y la suite actual de Vitest (`62` archivos / `336` pruebas) finalizaron sin errores de ejecución. No obstante, la inspección exhaustiva de código, las pruebas HTTP sobre el servidor compilado y la validación de reglas operativas e ICS identificaron **6 defectos reales** (`3` de severidad **Alta** y `3` de severidad **Media**) que bloquean la integración hacia `develop`.

Entre los hallazgos críticos para la operación en terreno destacan: el tratamiento erróneo del estado terminal `COMPLETADA` como llegada idempotente a `EN_CURSO` ante `409 Conflict` y la sobrescritura de `fechaInicio` en `reportarLlegadaCuadrilla` (`BUG-H42-PWA-01`); la pérdida de la bandera `sincronizacionPendiente` en `obtenerDetalleMision` cuando la llegada se reporta offline sobre una misión ya aceptada junto a un bloque duplicado corrupto en `useConnectivity` (`BUG-H42-PWA-02`); y el error `HTTP 404` por doble prefijo `/terreno/terreno/` en `NuevaMisionBanner` de la bandeja de cuadrilla (`BUG-H42-PWA-03`).

| Indicador / Verificación | Auditoría Inicial (`02/12/2026`) | Re-Test Final | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-42 PWA) | `22` casos | `(Pendiente)` | `6` defectos `ABIERTO` + `16` casos base `APROBADO` |
| Defectos abiertos por severidad | `0` Críticos, `3` Altos, `3` Medios | `(Pendiente)` | Rechazado en Code Review hasta subsanar `BUG-H42-PWA-01` .. `06` |
| Suite automatizada completa (`npm test -- --run`) | `62` archivos / `336` tests (`12.58s`) | `(Pendiente)` | `100%` pass sobre los tests existentes; brechas detectadas en cobertura H42 |
| Subconjunto dirigido HU-42 (`npx vitest run` 5 archivos) | `5` archivos / `72` tests (`3.12s`) | `(Pendiente)` | `CuadrillaDetailPage` (`16`), `misionesService` (`34`), `useConnectivity` (`8`), `offlineQueue` (`7`), `MisionDetalleShared` (`7`) |
| Ejecución filtrada `-t "Reporte de Llegada a Terreno"` | `1` archivo (`4` passed / `332` skipped) | `(Pendiente)` | Sin cobertura de RBAC sin permiso, offline H42 ni `GeolocationError` 403/409 |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | `(Pendiente)` | Cumple `no-restricted-imports` (`next/font/google` bloqueado) |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, exit `0`) | `(Pendiente)` | Mantiene aserción `as never` en `POST /api/misiones/{id}/llegada` (`BUG-H42-PWA-04`) |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | `(Pendiente)` | Next.js 16.3.4 (Webpack) con fuentes Noto Sans auto-alojadas |
| Verificación estática de emojis y fuentes en `src/` | **APROBADO** (`EMOJI_CHECK_DONE`, sin emojis) | `(Pendiente)` | Uso exclusivo de `lucide-react` y `next/font/local` |
| Verificación HTTP en vivo (`next start -p 3002`) | **OBSERVADO** (`404` en ruta de banner) | `(Pendiente)` | `307` sin cookie, `200` con cookie, `404` en `/terreno/terreno/cuadrilla/misiones/...` |

---

## 2. Registro Técnico de Defectos

### `BUG-H42-PWA-01` — Regresión de estado terminal `COMPLETADA` en `409 Conflict`, sobrescritura de `fechaInicio` en `201 Created` y encolamiento indebido ante `422` en `reportarLlegadaCuadrilla`
- **Severidad:** **Alta** (Integridad de Estados ICS / Precisión de Tiempos de Respuesta / Manejo de Errores)
- **Estado:** **ABIERTO**
- **Archivo afectado:** `src/services/misionesService.ts` (líneas `268`, `291–303`, `325–340`)
- **Descripción técnica:**
  1. **Omisión de estado `COMPLETADA` en `409 Conflict` (línea `293`):** La condición `if (/CANCELADA|RECHAZADA|CERRADA|FINALIZADA/i.test(msgConflict))` no contempla `COMPLETADA`, que es precisamente el estado rechazado por `sgrai-api` (`"No es posible reportar llegada a terreno para una misión con estado COMPLETADA."`). Ante dicha respuesta `409`, o ante un `409` sin glosa específica, el servicio interpreta erróneamente el conflicto como llegada idempotente (`yaReportadaPreviamente: true`) y sobreescribe localmente `mision.estado` a `'EN_CURSO'`.
  2. **Sobrescritura de `fechaInicio` en respuesta `201 Created` (línea `268`):** Se asigna `fechaInicio: resData.registradoEn || misionBase.fechaInicio || new Date().toISOString()`. Dado que la cuadrilla aceptó previamente la misión en H40 (`fechaInicio` ya contiene la hora de salida), anteponer `resData.registradoEn` reemplaza el **"Inicio de trayecto"** con la hora de llegada a terreno, corrompiendo el cálculo visual de tiempos hasta recargar desde servidor (en contraste con `useConnectivity.ts:351` y la ruta offline en `misionesService.ts:348`, que preservan `misionBase.fechaInicio || ...`).
  3. **Omisión de código `422` en errores no recuperables (línea `325`):** La guarda `if (status === 400 || status === 401 || status === 403 || status === 404)` omite `422`, provocando que una validación rechazada con `422` online caiga al flujo optimista offline y encole `REPORTAR_LLEGADA` en `outbox`.
- **Pasos para reproducir:**
  1. Invocar `reportarLlegadaCuadrilla` sobre una misión cuyo estado remoto cambió a `COMPLETADA` y el servidor responde `409 Conflict` con `"No es posible reportar llegada a terreno para una misión con estado COMPLETADA."`.
  2. Observar el valor devuelto (`yaReportadaPreviamente: true`, `mision.estado === 'EN_CURSO'`) y el registro guardado en IndexedDB.
  3. Invocar `reportarLlegadaCuadrilla` online tras H40 (`misionBase.fechaInicio = "2026-11-08T19:10:00.000Z"`) con respuesta `201 Created` (`registradoEn = "2026-11-08T19:30:00.000Z"`): `resultado.mision.fechaInicio` resulta sobrescrito a `"2026-11-08T19:30:00.000Z"`.
- **Comportamiento esperado:**
  - Aplicar lista positiva en `409` (`/llegada.*ya fue reportada|ya fue reportada previamente/i`), lanzando `MisionServiceError(409, ...)` y sincronizando estado real en cualquier otro conflicto (`COMPLETADA`, `CANCELADA`, `RECHAZADA`, `CERRADA`, `FINALIZADA`).
  - Asignar `fechaInicio: misionBase.fechaInicio || resData.registradoEn || new Date().toISOString()` para conservar el inicio de trayecto original.
  - Incluir `status === 422` en la lista de errores que lanzan `MisionServiceError` sin encolar en `outbox`.

---

### `BUG-H42-PWA-02` — Pérdida de bandera `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity`
- **Severidad:** **Alta** (Consistencia Offline-First / Integridad de Caché IndexedDB)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/services/misionesService.ts` (líneas `620–622`, `679–685`, `883`)
  - `src/hooks/useConnectivity.ts` (líneas `224–255` y bloque duplicado en `377–406`)
- **Descripción técnica:**
  1. **Reset prematuro de `sincronizacionPendiente` en `obtenerDetalleMision` (líneas `679–681` y `883`):** `mantenerOptimista` se evalúa únicamente como `Boolean(previaLocal?.sincronizacionPendiente && d.estado === 'DESPACHADA')`. Cuando la cuadrilla aceptó la asignación online (`d.estado === 'EN_CURSO'` en el servidor) y posteriormente presiona **"Llegada a Terreno"** sin señal (`sincronizacionPendiente: true`, `fechaLlegada` local presente, sin hito `LLEGADA_TERRENO` remoto todavía), cualquier llamada a `obtenerDetalleMision` antes de completarse el drenado de `outbox` calcula `mantenerOptimista = false` y fuerza `sincronizacionPendiente: false` (línea `883`). Esto elimina el indicador visual `"Pendiente de sincronizar"` en `MisionEstadoActivoCard` mientras la mutación `REPORTAR_LLEGADA` sigue pendiente en `outbox`.
  2. **Conservación indebida de `sincronizacionPendiente` en `sincronizarMisiones` ante estado terminal (línea `620`):** Si el servidor ya informa un estado terminal (`COMPLETADA`, `CANCELADA`, `RECHAZADA`), `sincronizarMisiones` continúa propagando `Boolean(previa?.sincronizacionPendiente)`.
  3. **Bloque duplicado `RECHAZAR_MISION` en `useConnectivity.ts` (líneas `377–406`):** Tras el manejador correcto de las líneas `224–255`, existe un segundo `if (procesada && accion.tipo === 'RECHAZAR_MISION')` que fuerza `estado: res.status === 422 ? local.estado : 'RECHAZADA'` aun cuando el rechazo falló con `403`, `404` o `409`.
- **Comportamiento esperado:**
  - En `obtenerDetalleMision`, considerar pendiente la llegada offline (`pendienteLlegadaOptimista = Boolean(previaLocal?.sincronizacionPendiente && previaLocal?.fechaLlegada && !hitoLlegadaRemoto && d.estado === 'EN_CURSO')`) para preservar `sincronizacionPendiente: true` hasta que el hito remoto `LLEGADA_TERRENO` exista o el outbox drene.
  - Limpiar `sincronizacionPendiente: false` cuando `sincronizarMisiones` reciba estados terminales del servidor.
  - Eliminar el bloque duplicado `if (procesada && accion.tipo === 'RECHAZAR_MISION')` de las líneas `377–406` de `useConnectivity.ts`.

---

### `BUG-H42-PWA-03` — Error `HTTP 404` por doble prefijo `/terreno/terreno/` al navegar desde `NuevaMisionBanner` en la bandeja de Cuadrilla
- **Severidad:** **Alta** (Funcional / Navegación Crítica hacia Flujo H40/H42)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/app/(terreno)/cuadrilla/misiones/page.tsx` (línea `153`)
  - Referencia comparativa: `next.config.ts` (línea `44`: `basePath: "/terreno"`), `src/components/misiones/NuevaMisionBanner.tsx` (línea `30`)
- **Descripción técnica:**
  `CuadrillaMisionesPage` suministra `urlDetalle={`/terreno/cuadrilla/misiones/${ultimaMisionAsignada.misionId}`}` a `NuevaMisionBanner`. Debido a que `next.config.ts` define `basePath: "/terreno"`, la invocación interna `router.push(destino)` antepone automáticamente `/terreno`, resolviendo la URL final a `/terreno/terreno/cuadrilla/misiones/{id}` y generando `HTTP 404 Not Found`. En contraste, `PatrullaMisionesPage.tsx:153` y `TerrenoHomePage` (`src/app/(terreno)/page.tsx:71`) ya emplean rutas relativas sin prefijo (`/cuadrilla/misiones/{id}`).
- **Pasos para reproducir:**
  1. Acceder a `/terreno/cuadrilla/misiones` autenticado como `DELEGADO_CUADRILLA`.
  2. Recibir un evento `mision:asignada` en `useMisionesSocket` y pulsar `"Ver Misión Asignada"` en `NuevaMisionBanner` (o solicitar `GET /terreno/terreno/cuadrilla/misiones/{id}` en el servidor Next.js).
  3. El servidor responde `HTTP/1.1 404 Not Found`.
- **Comportamiento esperado:**
  Pasar ruta relativa `urlDetalle={`/cuadrilla/misiones/${ultimaMisionAsignada.misionId}`}` en `src/app/(terreno)/cuadrilla/misiones/page.tsx:153` para que Next.js resuelva correctamente a `/terreno/cuadrilla/misiones/{id}` (`HTTP 200 OK`).

---

### `BUG-H42-PWA-04` — Aserción evasiva `as never` en llamada OpenAPI y desalineación documental del contrato H42 en `docs/`
- **Severidad:** **Media** (Contrato OpenAPI / Tipado Estricto / Documentación Técnica y QA)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/services/misionesService.ts` (línea `257`)
  - `src/types/api-generated.d.ts` (líneas `4148–4153`)
  - `docs/api/contratos-terreno.md` (línea `72` y ausencia de subsección detallada H42)
  - `docs/qa/matrices/matriz-pruebas-terreno.md` (líneas `26` y `37–39`)
- **Descripción técnica:**
  1. En `src/services/misionesService.ts:254-259`, la invocación `apiClient.POST('/api/misiones/{id}/llegada', { params: { path: { id: misionId } } as never, body: payload })` emplea `as never` para suprimir el error de compilación originado porque `api-generated.d.ts` declara `header.authorization: string` como obligatorio en ese endpoint (a diferencia de `/api/misiones/{id}/aceptar` donde es opcional), aun cuando el middleware `onRequest` de `client.ts` inyecta la cabecera automáticamente.
  2. En `docs/api/contratos-terreno.md:72`, la tabla general describe erróneamente el payload de `POST /api/misiones/{id}/llegada` como `(`lat`, `lng`, `precision`)`, cuando el contrato real OpenAPI (`ReportarLlegadaBody`) exige `{ latitud, longitud, observaciones? }`. Además, el documento carece de una subsección detallada para H42 (payload, respuesta `201 Created`, errores `400/401/403/404/409`, evento Socket.io `mision:hito_registrado` y manejo offline).
  3. En `docs/qa/matrices/matriz-pruebas-terreno.md`, las métricas globales indican `41` suites y `202` pruebas (frente a `62` suites y `336` pruebas reales en la rama) y marcan `TC-13` como `APROBADO` pese a los defectos abiertos en esta auditoría.
- **Comportamiento esperado:**
  - Eliminar `as never` en `misionesService.ts:257` alineando la opcionalidad del header en la especificación OpenAPI de `sgrai-api` (y regenerando `api-generated.d.ts`) o pasando la cabecera tipada de forma explícita igual que `sincronizarMisiones`.
  - Corregir `docs/api/contratos-terreno.md` indicando `(latitud, longitud, observaciones?)` e incorporar la subsección completa de H42 (`POST /api/misiones/{id}/llegada`) junto con la actualización de métricas en `matriz-pruebas-terreno.md`.

---

### `BUG-H42-PWA-05` — Bajo contraste cromático en botón `"Llegada a Terreno"`, altura táctil insuficiente en botón de contingencia y asimetría de layout
- **Severidad:** **Media** (Accesibilidad WCAG AA / Ergonomía de Terreno `AGENTS.md §2`)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/app/(terreno)/cuadrilla/misiones/[id]/CuadrillaDetailPage.module.css` (líneas `28–39` y `53–56`)
  - `src/app/(terreno)/layout.tsx` (línea `13`)
- **Descripción técnica:**
  1. `.arrivalButton` (`CuadrillaDetailPage.module.css:32-33`) sobreescribe el estilo accesible del componente base `Button.module.css` (`.primary` usa `--color-charcoal-dark` `#24272B` sobre `--color-accent-mint` `#4FAE9B`, con contraste `5.61:1`) forzando `color: var(--color-white) !important` (`#FFFFFF` sobre `#4FAE9B`). Esta combinación arroja una relación de contraste de **`2.67:1`**, incumpliendo el umbral mínimo WCAG AA (`4.5:1`) y la directriz de legibilidad bajo luz solar directa (`AGENTS.md §2`, `GEMINI.md §3`).
  2. `.contingencyButton` (`CuadrillaDetailPage.module.css:53-56`), aplicado al botón **"Registrar llegada con ubicación de la misión"** (`size="sm"`), define `min-height: 44px`, por debajo del objetivo táctil mínimo obligatorio de **`48px`** para operación con guantes o a una mano.
  3. En `src/app/(terreno)/layout.tsx:13`, `RUTAS_ANCHO_COMPLETO` incluye únicamente `/patrulla/misiones/[id]`, dejando `/cuadrilla/misiones/[id]` con padding lateral adicional pese a compartir `MisionDetailLayout.module.css`.
- **Comportamiento esperado:**
  - Respetar el contraste `#24272B` sobre `#4FAE9B` (o utilizar `variant="teal"` `#1B6F7D` con `#FFFFFF`, contraste `5.73:1`) en `.arrivalButton`.
  - Establecer `min-height: 48px` (y `size="md"`) en `.contingencyButton`.
  - Evaluar la inclusión de `/^\/cuadrilla\/misiones\/[^/]+\/?$/` en `RUTAS_ANCHO_COMPLETO` para consistencia visual con patrulla.

---

### `BUG-H42-PWA-06` — Cobertura insuficiente de pruebas automatizadas para Geolocation API, RBAC/offline H42 y brecha en fallback de `socketClient.ts` / reconciliación de Cuadrilla
- **Severidad:** **Media** (Aseguramiento de Calidad / Cobertura de Pruebas / Tiempo Real)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/services/__tests__/misionesService.test.ts` (líneas `237–384`)
  - `src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx` (líneas `392–573`)
  - `src/lib/socket/socketClient.ts` (líneas `9–16`) y `src/context/NotificacionesTerrenoContext.tsx` (línea `72`)
- **Descripción técnica:**
  1. **Cobertura nula de `obtenerCoordenadasGps`:** Todas las pruebas unitarias de `reportarLlegadaCuadrilla` en `misionesService.test.ts` pasan `coordenadas` explícitas o `usarUbicacionMision: true`; ninguna prueba mockea `navigator.geolocation.getCurrentPosition` para validar éxito en alta precisión, denegación (`code: 1` $\rightarrow$ `PERMISO_DENEGADO`), indisponibilidad (`code: 2`), timeout con fallback automático a baja precisión (`code: 3` en `aec3478`) ni ausencia de soporte (`NO_SOPORTADO`).
  2. **Brechas en pruebas de componente `CuadrillaDetailPage.test.tsx`:** El bloque `Reporte de Llegada a Terreno (H42 post-H40)` carece de casos que verifiquen: (a) ocultamiento del botón **"Llegada a Terreno"** cuando la misión está `EN_CURSO` sin el permiso `misiones:terreno:ejecutar` (CA-7); (b) flujo completo offline de llegada (`enColaOffline: true`, toast `"Guardado sin conexión"`, banner de cola local y limpieza tras `sgrai:outbox-synced`); y (c) manejo en UI de errores `MisionServiceError` (`403`/`409` terminal).
  3. **Fallback de Socket.io y reconciliación:** `socketClient.ts:14` mantiene fallback `'http://localhost:3001'` en lugar de `window.location.origin` cuando `.env` deja vacías las variables públicas, y `NotificacionesTerrenoContext.tsx:72` restringe `reconciliarMisiones()` a `if (!esPatrulla ...)` sin cubrir reconciliación ante reconexión para `DELEGADO_CUADRILLA`.
- **Comportamiento esperado:**
  - Incorporar pruebas unitarias para `obtenerCoordenadasGps` (incluyendo fallback ante timeout/indisponibilidad y errores `GeolocationError`) y pruebas en `CuadrillaDetailPage.test.tsx` para RBAC `permisoEjecutar: false` en `EN_CURSO`, llegada offline y errores `403`/`409`.
  - Alinear `resolveSocketUrl()` en `socketClient.ts` con `window.location.origin` (como `client.ts`) y documentar/habilitar la reconciliación de misiones pendientes para cuadrillas según soporte de `sgrai-api`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H42-PWA-01` | Regresión de estado terminal `COMPLETADA` en `409`, sobrescritura de `fechaInicio` en `201` y encolamiento indebido en `422` en `reportarLlegadaCuadrilla` | Funcional / Regla ICS | Servicios | Alta | Misión aceptada (`fechaInicio` previa) o en estado terminal `COMPLETADA`; respuestas HTTP `201`, `409` y `422` | `POST /api/misiones/{id}/llegada` con `409 ("...estado COMPLETADA")`, `201 (registradoEn)` o `422` | `409` terminal lanza `MisionServiceError(409)` sin pasar a `EN_CURSO`; `201` conserva `misionBase.fechaInicio`; `422` lanza error sin encolar | `409 COMPLETADA` pasa localmente a `EN_CURSO`; `201` sobreescribe `fechaInicio` con `registradoEn`; `422` encola en `outbox` | ABIERTO | 02/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-02` | Pérdida de `sincronizacionPendiente` en `obtenerDetalleMision` tras llegada offline y bloque duplicado `RECHAZAR_MISION` en `useConnectivity` | Offline-First / Persistencia | Servicios / Hooks | Alta | Misión `EN_CURSO` con `REPORTAR_LLEGADA` pendiente en `outbox` y `sincronizacionPendiente: true` | `GET /api/misiones/{id}` (`estado: EN_CURSO` sin hito `LLEGADA_TERRENO`); drenado `RECHAZAR_MISION` con `403`/`409` | `obtenerDetalleMision` preserva `sincronizacionPendiente: true` hasta sincronizar llegada; `useConnectivity` no fuerza `RECHAZADA` ante `403`/`409` | `obtenerDetalleMision` resetea `sincronizacionPendiente: false`; bloque duplicado en `useConnectivity.ts:397` fuerza `RECHAZADA` | ABIERTO | 02/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-03` | Error HTTP `404` por doble prefijo `/terreno/terreno/` en `NuevaMisionBanner` desde bandeja `/cuadrilla/misiones` | Funcional / Navegación | Integración / Sistema | Alta | `next.config.ts` con `basePath: "/terreno"` y alerta `mision:asignada` en `CuadrillaMisionesPage` | `urlDetalle` en `CuadrillaMisionesPage.tsx:153` y `GET /terreno/terreno/cuadrilla/misiones/{id}` | `urlDetalle` debe ser ruta relativa `/cuadrilla/misiones/{id}` para resolver a `/terreno/cuadrilla/misiones/{id}` (`200 OK`) | `CuadrillaMisionesPage` pasa `/terreno/cuadrilla/misiones/...`; servidor responde `HTTP/1.1 404 Not Found` | ABIERTO | 02/12/2026 20:43 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-04` | Uso de `as never` en `apiClient.POST('/api/misiones/{id}/llegada')` y desalineación de contrato/métricas en `docs/` | Contrato OpenAPI / Documental | Estática / Documentación | Media | Archivo `src/services/misionesService.ts`, `api-generated.d.ts`, `contratos-terreno.md` y `matriz-pruebas-terreno.md` | Revisión de línea `257` de `misionesService.ts`, línea `72` de `contratos-terreno.md` y líneas `26, 37-39` de `matriz-pruebas-terreno.md` | Tipado estricto sin `as never`; documentación refleja `{ latitud, longitud, observaciones? }` y métricas reales | `as never` suprime chequeo de `params`; `contratos-terreno.md` indica `(lat, lng, precision)` sin subsección H42; matriz desactualizada | ABIERTO | 02/12/2026 20:41 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-05` | Bajo contraste (`2.67:1`) en `.arrivalButton`, botón de contingencia `< 48px` (`44px`) y exclusión de ancho completo en `TerrenoLayout` | UI / Accesibilidad / Ergonomía | Estática / CSS | Media | Hojas CSS `CuadrillaDetailPage.module.css` y `src/app/(terreno)/layout.tsx` | `.arrivalButton` (`#FFFFFF` sobre `#4FAE9B`), `.contingencyButton` (`min-height: 44px`), `RUTAS_ANCHO_COMPLETO` | Contraste $\ge 4.5:1$ (WCAG AA), botones de acción $\ge 48\text{px}$ y layout homologado entre patrulla y cuadrilla | `.arrivalButton` fuerza `#FFFFFF` sobre `#4FAE9B` (`2.67:1`); `.contingencyButton` mide `44px`; ruta cuadrilla fuera de `RUTAS_ANCHO_COMPLETO` | ABIERTO | 02/12/2026 20:41 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H42-PWA-06` | Cobertura ausente de `obtenerCoordenadasGps`, RBAC/offline H42 en `CuadrillaDetailPage.test.tsx` y fallback `localhost:3001` en `socketClient.ts` | Cobertura / Tiempo Real | Unitaria / Integración | Media | Suites `misionesService.test.ts`, `CuadrillaDetailPage.test.tsx`, `socketClient.ts` y `NotificacionesTerrenoContext.tsx` | Búsqueda de mocks de `navigator.geolocation.getCurrentPosition`, tests `permisoEjecutar: false` en `EN_CURSO` y `resolveSocketUrl()` | Cobertura explícita de éxito/errores GPS, RBAC/offline H42 en UI, origen dinámico en socket y reconciliación cuadrilla | `obtenerCoordenadasGps` sin tests unitarios; UI H42 sin test RBAC/offline; `socketClient.ts` cae a `localhost:3001` y `reconciliarMisiones` ignora cuadrilla | ABIERTO | 02/12/2026 20:42 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H42-PWA-01` | Prioridad de flujo H40 sobre H42: ocultar `"Llegada a Terreno"` mientras la misión está `DESPACHADA` y mostrar `"Aceptar Asignación"` | Funcional / UI (CA-1) | Componentes | Alta | Usuario `DELEGADO_CUADRILLA` con permiso `misiones:terreno:ejecutar`, `unidadActiva: true` y misión `DESPACHADA` | `CuadrillaMisionDetailPage` renderizada con `mockMisionDespachada` (`estado: 'DESPACHADA'`) | Se muestra `"Aceptar Asignación"` y `"Rechazar Misión"`; el botón `"Llegada a Terreno"` permanece oculto hasta aceptar | Verificado en `CuadrillaDetailPage.test.tsx`: `"Aceptar Asignación"` presente y `"Llegada a Terreno"` ausente | APROBADO | 02/12/2026 20:39 | N/A | feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts |
| `CP-H42-PWA-02` | Habilitación del botón destacado `"Llegada a Terreno"` tras aceptar la asignación (estado `EN_CURSO` sin arribo previo) | Funcional / UI (CA-1) | Componentes | Crítica | Misión en estado `EN_CURSO` sin `fechaLlegada` ni `datosAdicionales.hitoLlegada`, `unidadActiva: true` y permiso `misiones:terreno:ejecutar` | `mockMisionEnCursoSinLlegada` (`estado: 'EN_CURSO'`, `fechaLlegada: null`) | Renderiza tarjeta `"Confirmación de arribo"` con botón destacado `"Llegada a Terreno"` | Verificado en `CuadrillaDetailPage.test.tsx` (`2` pruebas validando transición post-H40 y estado inicial `EN_CURSO`) | APROBADO | 02/12/2026 20:39 | N/A | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-03` | Ocultamiento de `"Llegada a Terreno"` y modo `"Solo lectura"` en misiones `COMPLETADA`, `RECHAZADA` o con cuadrilla desactivada | Seguridad / Regla Negocio | Componentes | Alta | Misión en estado `COMPLETADA` o unidad desactivada (`unidadActiva: false`) | `mockMisionCompletada` (`estado: 'COMPLETADA'`) | No renderiza `"Llegada a Terreno"` y muestra aviso `"Solo lectura"` | Verificado en `CuadrillaDetailPage.test.tsx`: botón ausente y texto `"Solo lectura"` visible | APROBADO | 02/12/2026 20:39 | N/A | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-04` | Invocación online a `POST /api/misiones/{id}/llegada` con respuesta `201 Created`, toast y transición a `"En Trabajos de Terreno"` | Funcional / Integración (CA-2, CA-3) | Servicios / Componentes | Crítica | `navigator.onLine = true`, misión `EN_CURSO` y coordenadas válidas `{ latitud: -39.81422, longitud: -73.24591 }` | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` y clic en `"Llegada a Terreno"` | Envía `POST` a `/api/misiones/{id}/llegada`, persiste `estado: 'EN_CURSO'` y `fechaLlegada`, emite toast `"Llegada registrada"` y muestra `"En Trabajos de Terreno"` | `misionesService.test.ts` y `CuadrillaDetailPage.test.tsx` verifican invocación, payload, toast y panel activo sin botón de llegada | APROBADO | 02/12/2026 20:39 | N/A | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-05` | Validación estricta de rangos WGS84 (`[-90, 90]` / `[-180, 180]`) y sanitización de `observaciones` en `validarPayloadLlegadaMision` | Validación / Negativa | Unitaria | Alta | Función `validarPayloadLlegadaMision` importada desde `src/services/misionesService.ts` | Válido `{ latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }`; inválidos `latitud: -95`, `longitud: 200` | Acepta coordenadas válidas recortando `observaciones`; lanza `MisionServiceError(400)` ante latitud/longitud fuera de rango | `misionesService.test.ts` aprueba `3/3` aserciones de `validarPayloadLlegadaMision` | APROBADO | 02/12/2026 20:39 | N/A | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-06` | Manejo de error `GeolocationError` (permiso denegado) y flujo de contingencia con ubicación georreferenciada de la misión | Hardware / Resiliencia (CA-2) | Componentes / Servicios | Alta | Misión `EN_CURSO` con `coordenadas: { lat: -39.81422, lng: -73.24591 }` y fallo GPS (`PERMISO_DENEGADO`) | Rechazo con `GeolocationError('PERMISO_DENEGADO', ...)` seguido de clic en botón de contingencia | Muestra alerta `role="alert"` explicando el error GPS y habilita `"Registrar llegada con ubicación de la misión"` (`usarUbicacionMision: true`) | Verificado en `CuadrillaDetailPage.test.tsx` y `misionesService.test.ts`: ejecuta contingencia y transiciona a `"En Trabajos de Terreno"` | APROBADO | 02/12/2026 20:39 | N/A | test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42) |
| `CP-H42-PWA-07` | Manejo idempotente de `409 Conflict` cuando la llegada ya había sido reportada previamente en el servidor | Concurrencia / Idempotencia | Servicios | Alta | Misión reportada doblemente; API responde `409` con `"La llegada a terreno ya fue reportada"` | `response: { status: 409 }`, `error: { message: 'La llegada a terreno ya fue reportada' }` | Retorna `yaReportadaPreviamente: true`, `enColaOffline: false`, estado `EN_CURSO` y persiste localmente sin error bloqueante | Verificado en `misionesService.test.ts`: `yaReportadaPreviamente: true` y guardado en IndexedDB | APROBADO | 02/12/2026 20:39 | N/A | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-08` | Rechazo explícito ante `403 Forbidden` sin encolar mutación en `outbox` | Seguridad / RBAC (CA-7) | Servicios | Crítica | Usuario sin permiso `misiones:terreno:ejecutar` o no delegado de la cuadrilla; API responde `403` | `response: { status: 403 }`, `error: { message: 'No es el delegado asignado' }` | Lanza `MisionServiceError(403)` sin guardar estado optimista ni encolar `REPORTAR_LLEGADA` | Verificado en `misionesService.test.ts`: lanza `MisionServiceError` (`statusCode: 403`) | APROBADO | 02/12/2026 20:39 | N/A | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-09` | Persistencia optimista en IndexedDB y encolamiento `REPORTAR_LLEGADA` en `outbox` sin cobertura celular (`navigator.onLine === false`) | Offline-First / Persistencia | Servicios | Crítica | Dispositivo sin señal (`navigator.onLine = false`) y coordenadas capturadas | `reportarLlegadaCuadrilla('mis-cuadrilla-01', ...)` con `onLine = false` | Guarda localmente `estado: 'EN_CURSO'`, `sincronizacionPendiente: true` y encola `{ tipo: 'REPORTAR_LLEGADA', url: '/api/misiones/mis-cuadrilla-01/llegada', metodo: 'POST' }` | Verificado en `misionesService.test.ts`: retorna `enColaOffline: true` y llama `encolarAccionOutbox` | APROBADO | 02/12/2026 20:39 | N/A | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-10` | Drenado automático de acción `REPORTAR_LLEGADA` desde `outbox` al reconectar, limpiando `sincronizacionPendiente` | Offline-First / Sincronización | Hooks / IndexedDB | Crítica | Acción `REPORTAR_LLEGADA` en `outbox` y misión local con `sincronizacionPendiente: true` | `POST /api/misiones/mis-cuad-42/llegada` mockeado con `201` y `registradoEn: '2026-11-22T14:20:00Z'` | Transmite `POST`, actualiza `fechaLlegada` con `registradoEn`, limpia `sincronizacionPendiente: false` y elimina la acción de `outbox` | Verificado en `useConnectivity.test.ts` y `offlineQueue.test.ts` (`REPORTAR_LLEGADA` sincronizada) | APROBADO | 02/12/2026 20:39 | N/A | feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42) |
| `CP-H42-PWA-11` | Mapeo de hito `LLEGADA_TERRENO` desde `GET /api/misiones/{id}` y renderizado destacado en `MisionBitacoraTimeline` | Integración / UI (CA-4, CA-6) | Servicios / Componentes | Alta | Respuesta `GET /api/misiones/{id}` con hito `LLEGADA_TERRENO` en `bitacoraTiempos` | Hito `{ hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }` | `obtenerDetalleMision` extrae `fechaLlegada`; `MisionBitacoraTimeline` destaca `"Llegada a Terreno"` con coordenadas y responsable | Verificado en `misionesService.test.ts` y `MisionDetalleShared.test.tsx` (`7/7` pruebas aprobadas) | APROBADO | 02/12/2026 20:39 | N/A | feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla |
| `CP-H42-PWA-12` | Protección perimetral en `src/proxy.ts` (redirección a `/terreno/login` sin cookie vs `200 OK` con cookie en `/cuadrilla/misiones/[id]`) | Seguridad / Perímetro | Sistema / HTTP | Alta | Servidor Next.js productivo compilado ejecutándose en puerto `3002` | `GET /terreno/cuadrilla/misiones/70000000-...-0001` sin cookie vs con cookie `sgrai_auth_token` | `307 Temporary Redirect` hacia `/terreno/login?returnUrl=...` sin cookie; `200 OK` con cookie | Verificado en vivo con `curl`: responde `307` sin cookie y `200 OK` con cookie | APROBADO | 02/12/2026 20:43 | N/A | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-13` | Compilación TypeScript (`tsc --noEmit`), empaquetado productivo Next.js (`npm run build`) y análisis ESLint (`npm run lint`) | Estática / Compilación | Sistema | Alta | Rama `feature/H42-reporte-llegada-cuadrilla` con dependencias instaladas | Comandos `npx tsc --noEmit`, `npm run lint`, `npm run build` | Exit code `0` en las tres herramientas, `0` errores ESLint y `8/8` páginas generadas | `tsc` (`0` errores), `lint` (`0` errores, `0` warnings) y `next build` (`8/8` estáticas, `9` rutas) exitosos | APROBADO | 02/12/2026 20:40 | N/A | fix(terreno): agregar fallback automático de geolocalización ante timeout GPS en frío |
| `CP-H42-PWA-14` | Verificación de diseño plano (`0px`), iconografía exclusiva `lucide-react` (`0` emojis) y tipografía Noto Sans auto-alojada (`next/font/local`) | UI / Estándar Visual | Estática / CSS | Media | Código fuente en `src/`, `layout.tsx`, `tokens.css` y `CuadrillaDetailPage.module.css` | Búsqueda regex de emojis, `next/font/google` y `border-radius` | `0` emojis en `src/`, `0` imports de `next/font/google`, esquinas rectas `0px` | Verificado mediante scripts estáticos (`EMOJI_CHECK_DONE`, `OK: sin Google Fonts`) y revisión CSS | APROBADO | 02/12/2026 20:40 | N/A | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-15` | Verificación de infraestructura PWA: headers de `public/sw.js` (`Service-Worker-Allowed: /terreno`) y `manifest.webmanifest` | Infraestructura PWA | Sistema / HTTP | Media | Servidor Next.js productivo compilado ejecutándose en puerto `3002` | `GET /terreno/sw.js` y `GET /terreno/manifest.webmanifest` | `sw.js` con `Service-Worker-Allowed: /terreno` y `Cache-Control: no-cache`; `manifest` válido en `es-CL` | Verificado en vivo con `curl`: ambos endpoints retornan `200 OK` con headers y JSON esperados | APROBADO | 02/12/2026 20:43 | N/A | feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42) |
| `CP-H42-PWA-16` | Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (`AGENTS.md §5`) | Documentación | Documental | Media | Archivo `docs/manuals/H42-reporte-llegada-cuadrilla.md` | Revisión estructural frente a `AGENTS.md §5` y textos reales de UI | Incluye propósito, permisos GPS (`Permitir mientras la app está en uso`), contingencia, pasos UI y sección `Comportamiento sin Conexión` | Manual completo de `65` líneas alineado con los textos reales de `CuadrillaMisionDetailPage` y `ConnectionStatusBadge` | APROBADO | 02/12/2026 20:38 | N/A | docs(cuadrilla): agregar manual H40 y actualizar manual H42, contratos API, componentes y matriz QA |

---

## 4. Bloque TSV Consolidado (Exportable a Hoja de Cálculo)

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H42-PWA-01	Regresión de estado terminal COMPLETADA en 409, sobrescritura de fechaInicio en 201 y encolamiento indebido en 422 en reportarLlegadaCuadrilla	Funcional / Regla ICS	Servicios	Alta	Misión aceptada (fechaInicio previa) o en estado terminal COMPLETADA; respuestas HTTP 201, 409 y 422	POST /api/misiones/{id}/llegada con 409 ("...estado COMPLETADA"), 201 (registradoEn) o 422	409 terminal lanza MisionServiceError(409) sin pasar a EN_CURSO; 201 conserva misionBase.fechaInicio; 422 lanza error sin encolar	409 COMPLETADA pasa localmente a EN_CURSO; 201 sobreescribe fechaInicio con registradoEn; 422 encola en outbox	ABIERTO	02/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-02	Pérdida de sincronizacionPendiente en obtenerDetalleMision tras llegada offline y bloque duplicado RECHAZAR_MISION en useConnectivity	Offline-First / Persistencia	Servicios / Hooks	Alta	Misión EN_CURSO con REPORTAR_LLEGADA pendiente en outbox y sincronizacionPendiente: true	GET /api/misiones/{id} (estado: EN_CURSO sin hito LLEGADA_TERRENO); drenado RECHAZAR_MISION con 403/409	obtenerDetalleMision preserva sincronizacionPendiente: true hasta sincronizar llegada; useConnectivity no fuerza RECHAZADA ante 403/409	obtenerDetalleMision resetea sincronizacionPendiente: false; bloque duplicado en useConnectivity.ts:397 fuerza RECHAZADA	ABIERTO	02/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-03	Error HTTP 404 por doble prefijo /terreno/terreno/ en NuevaMisionBanner desde bandeja /cuadrilla/misiones	Funcional / Navegación	Integración / Sistema	Alta	next.config.ts con basePath: "/terreno" y alerta mision:asignada en CuadrillaMisionesPage	urlDetalle en CuadrillaMisionesPage.tsx:153 y GET /terreno/terreno/cuadrilla/misiones/{id}	urlDetalle debe ser ruta relativa /cuadrilla/misiones/{id} para resolver a /terreno/cuadrilla/misiones/{id} (200 OK)	CuadrillaMisionesPage pasa /terreno/cuadrilla/misiones/...; servidor responde HTTP/1.1 404 Not Found	ABIERTO	02/12/2026 20:43	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-04	Uso de as never en apiClient.POST('/api/misiones/{id}/llegada') y desalineación de contrato/métricas en docs/	Contrato OpenAPI / Documental	Estática / Documentación	Media	Archivo src/services/misionesService.ts, api-generated.d.ts, contratos-terreno.md y matriz-pruebas-terreno.md	Revisión de línea 257 de misionesService.ts, línea 72 de contratos-terreno.md y líneas 26, 37-39 de matriz-pruebas-terreno.md	Tipado estricto sin as never; documentación refleja { latitud, longitud, observaciones? } y métricas reales	as never suprime chequeo de params; contratos-terreno.md indica (lat, lng, precision) sin subsección H42; matriz desactualizada	ABIERTO	02/12/2026 20:41	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-05	Bajo contraste (2.67:1) en .arrivalButton, botón de contingencia < 48px (44px) y exclusión de ancho completo en TerrenoLayout	UI / Accesibilidad / Ergonomía	Estática / CSS	Media	Hojas CSS CuadrillaDetailPage.module.css y src/app/(terreno)/layout.tsx	.arrivalButton (#FFFFFF sobre #4FAE9B), .contingencyButton (min-height: 44px), RUTAS_ANCHO_COMPLETO	Contraste >= 4.5:1 (WCAG AA), botones de acción >= 48px y layout homologado entre patrulla y cuadrilla	.arrivalButton fuerza #FFFFFF sobre #4FAE9B (2.67:1); .contingencyButton mide 44px; ruta cuadrilla fuera de RUTAS_ANCHO_COMPLETO	ABIERTO	02/12/2026 20:41	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H42-PWA-06	Cobertura ausente de obtenerCoordenadasGps, RBAC/offline H42 en CuadrillaDetailPage.test.tsx y fallback localhost:3001 en socketClient.ts	Cobertura / Tiempo Real	Unitaria / Integración	Media	Suites misionesService.test.ts, CuadrillaDetailPage.test.tsx, socketClient.ts y NotificacionesTerrenoContext.tsx	Búsqueda de mocks de navigator.geolocation.getCurrentPosition, tests permisoEjecutar: false en EN_CURSO y resolveSocketUrl()	Cobertura explícita de éxito/errores GPS, RBAC/offline H42 en UI, origen dinámico en socket y reconciliación cuadrilla	obtenerCoordenadasGps sin tests unitarios; UI H42 sin test RBAC/offline; socketClient.ts cae a localhost:3001 y reconciliarMisiones ignora cuadrilla	ABIERTO	02/12/2026 20:42	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H42-PWA-01	Prioridad de flujo H40 sobre H42: ocultar "Llegada a Terreno" mientras la misión está DESPACHADA y mostrar "Aceptar Asignación"	Funcional / UI (CA-1)	Componentes	Alta	Usuario DELEGADO_CUADRILLA con permiso misiones:terreno:ejecutar, unidadActiva: true y misión DESPACHADA	CuadrillaMisionDetailPage renderizada con mockMisionDespachada (estado: 'DESPACHADA')	Se muestra "Aceptar Asignación" y "Rechazar Misión"; el botón "Llegada a Terreno" permanece oculto hasta aceptar	Verificado en CuadrillaDetailPage.test.tsx: "Aceptar Asignación" presente y "Llegada a Terreno" ausente	APROBADO	02/12/2026 20:39	N/A	feat(cuadrilla): extraer MisionDetalleShared, priorizar H40 sobre H42 y homologar toasts
CP-H42-PWA-02	Habilitación del botón destacado "Llegada a Terreno" tras aceptar la asignación (estado EN_CURSO sin arribo previo)	Funcional / UI (CA-1)	Componentes	Crítica	Misión en estado EN_CURSO sin fechaLlegada ni datosAdicionales.hitoLlegada, unidadActiva: true y permiso misiones:terreno:ejecutar	mockMisionEnCursoSinLlegada (estado: 'EN_CURSO', fechaLlegada: null)	Renderiza tarjeta "Confirmación de arribo" con botón destacado "Llegada a Terreno"	Verificado en CuadrillaDetailPage.test.tsx (2 pruebas validando transición post-H40 y estado inicial EN_CURSO)	APROBADO	02/12/2026 20:39	N/A	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-03	Ocultamiento de "Llegada a Terreno" y modo "Solo lectura" en misiones COMPLETADA, RECHAZADA o con cuadrilla desactivada	Seguridad / Regla Negocio	Componentes	Alta	Misión en estado COMPLETADA o unidad desactivada (unidadActiva: false)	mockMisionCompletada (estado: 'COMPLETADA')	No renderiza "Llegada a Terreno" y muestra aviso "Solo lectura"	Verificado en CuadrillaDetailPage.test.tsx: botón ausente y texto "Solo lectura" visible	APROBADO	02/12/2026 20:39	N/A	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-04	Invocación online a POST /api/misiones/{id}/llegada con respuesta 201 Created, toast y transición a "En Trabajos de Terreno"	Funcional / Integración (CA-2, CA-3)	Servicios / Componentes	Crítica	navigator.onLine = true, misión EN_CURSO y coordenadas válidas { latitud: -39.81422, longitud: -73.24591 }	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) y clic en "Llegada a Terreno"	Envía POST a /api/misiones/{id}/llegada, persiste estado: 'EN_CURSO' y fechaLlegada, emite toast "Llegada registrada" y muestra "En Trabajos de Terreno"	misionesService.test.ts y CuadrillaDetailPage.test.tsx verifican invocación, payload, toast y panel activo sin botón de llegada	APROBADO	02/12/2026 20:39	N/A	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-05	Validación estricta de rangos WGS84 ([-90, 90] / [-180, 180]) y sanitización de observaciones en validarPayloadLlegadaMision	Validación / Negativa	Unitaria	Alta	Función validarPayloadLlegadaMision importada desde src/services/misionesService.ts	Válido { latitud: -39.81422, longitud: -73.24591, observaciones: "  Equipo en terreno  " }; inválidos latitud: -95, longitud: 200	Acepta coordenadas válidas recortando observaciones; lanza MisionServiceError(400) ante latitud/longitud fuera de rango	misionesService.test.ts aprueba 3/3 aserciones de validarPayloadLlegadaMision	APROBADO	02/12/2026 20:39	N/A	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-06	Manejo de error GeolocationError (permiso denegado) y flujo de contingencia con ubicación georreferenciada de la misión	Hardware / Resiliencia (CA-2)	Componentes / Servicios	Alta	Misión EN_CURSO con coordenadas: { lat: -39.81422, lng: -73.24591 } y fallo GPS (PERMISO_DENEGADO)	Rechazo con GeolocationError('PERMISO_DENEGADO', ...) seguido de clic en botón de contingencia	Muestra alerta role="alert" explicando el error GPS y habilita "Registrar llegada con ubicación de la misión" (usarUbicacionMision: true)	Verificado en CuadrillaDetailPage.test.tsx y misionesService.test.ts: ejecuta contingencia y transiciona a "En Trabajos de Terreno"	APROBADO	02/12/2026 20:39	N/A	test(cuadrilla): añadir pruebas unitarias y de integración para reporte de llegada (H42)
CP-H42-PWA-07	Manejo idempotente de 409 Conflict cuando la llegada ya había sido reportada previamente en el servidor	Concurrencia / Idempotencia	Servicios	Alta	Misión reportada doblemente; API responde 409 con "La llegada a terreno ya fue reportada"	response: { status: 409 }, error: { message: 'La llegada a terreno ya fue reportada' }	Retorna yaReportadaPreviamente: true, enColaOffline: false, estado EN_CURSO y persiste localmente sin error bloqueante	Verificado en misionesService.test.ts: yaReportadaPreviamente: true y guardado en IndexedDB	APROBADO	02/12/2026 20:39	N/A	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-08	Rechazo explícito ante 403 Forbidden sin encolar mutación en outbox	Seguridad / RBAC (CA-7)	Servicios	Crítica	Usuario sin permiso misiones:terreno:ejecutar o no delegado de la cuadrilla; API responde 403	response: { status: 403 }, error: { message: 'No es el delegado asignado' }	Lanza MisionServiceError(403) sin guardar estado optimista ni encolar REPORTAR_LLEGADA	Verificado en misionesService.test.ts: lanza MisionServiceError (statusCode: 403)	APROBADO	02/12/2026 20:39	N/A	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-09	Persistencia optimista en IndexedDB y encolamiento REPORTAR_LLEGADA en outbox sin cobertura celular (navigator.onLine === false)	Offline-First / Persistencia	Servicios	Crítica	Dispositivo sin señal (navigator.onLine = false) y coordenadas capturadas	reportarLlegadaCuadrilla('mis-cuadrilla-01', ...) con onLine = false	Guarda localmente estado: 'EN_CURSO', sincronizacionPendiente: true y encola { tipo: 'REPORTAR_LLEGADA', url: '/api/misiones/mis-cuadrilla-01/llegada', metodo: 'POST' }	Verificado en misionesService.test.ts: retorna enColaOffline: true y llama encolarAccionOutbox	APROBADO	02/12/2026 20:39	N/A	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-10	Drenado automático de acción REPORTAR_LLEGADA desde outbox al reconectar, limpiando sincronizacionPendiente	Offline-First / Sincronización	Hooks / IndexedDB	Crítica	Acción REPORTAR_LLEGADA en outbox y misión local con sincronizacionPendiente: true	POST /api/misiones/mis-cuad-42/llegada mockeado con 201 y registradoEn: '2026-11-22T14:20:00Z'	Transmite POST, actualiza fechaLlegada con registradoEn, limpia sincronizacionPendiente: false y elimina la acción de outbox	Verificado en useConnectivity.test.ts y offlineQueue.test.ts (REPORTAR_LLEGADA sincronizada)	APROBADO	02/12/2026 20:39	N/A	feat(services): implementar servicio de llegada con GPS, manejo offline y sincronización (H42)
CP-H42-PWA-11	Mapeo de hito LLEGADA_TERRENO desde GET /api/misiones/{id} y renderizado destacado en MisionBitacoraTimeline	Integración / UI (CA-4, CA-6)	Servicios / Componentes	Alta	Respuesta GET /api/misiones/{id} con hito LLEGADA_TERRENO en bitacoraTiempos	Hito { hito: 'LLEGADA_TERRENO', timestamp: '2026-11-22T14:15:00.000Z', latitud: -39.8142, longitud: -73.2459 }	obtenerDetalleMision extrae fechaLlegada; MisionBitacoraTimeline destaca "Llegada a Terreno" con coordenadas y responsable	Verificado en misionesService.test.ts y MisionDetalleShared.test.tsx (7/7 pruebas aprobadas)	APROBADO	02/12/2026 20:39	N/A	feat(terreno): reutilizar MisionBitacoraTimeline y MisionRechazoBanner entre cuadrilla y patrulla
CP-H42-PWA-12	Protección perimetral en src/proxy.ts (redirección a /terreno/login sin cookie vs 200 OK con cookie en /cuadrilla/misiones/[id])	Seguridad / Perímetro	Sistema / HTTP	Alta	Servidor Next.js productivo compilado ejecutándose en puerto 3002	GET /terreno/cuadrilla/misiones/70000000-...-0001 sin cookie vs con cookie sgrai_auth_token	307 Temporary Redirect hacia /terreno/login?returnUrl=... sin cookie; 200 OK con cookie	Verificado en vivo con curl: responde 307 sin cookie y 200 OK con cookie	APROBADO	02/12/2026 20:43	N/A	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-13	Compilación TypeScript (tsc --noEmit), empaquetado productivo Next.js (npm run build) y análisis ESLint (npm run lint)	Estática / Compilación	Sistema	Alta	Rama feature/H42-reporte-llegada-cuadrilla con dependencias instaladas	Comandos npx tsc --noEmit, npm run lint, npm run build	Exit code 0 en las tres herramientas, 0 errores ESLint y 8/8 páginas generadas	tsc (0 errores), lint (0 errores, 0 warnings) y next build (8/8 estáticas, 9 rutas) exitosos	APROBADO	02/12/2026 20:40	N/A	fix(terreno): agregar fallback automático de geolocalización ante timeout GPS en frío
CP-H42-PWA-14	Verificación de diseño plano (0px), iconografía exclusiva lucide-react (0 emojis) y tipografía Noto Sans auto-alojada (next/font/local)	UI / Estándar Visual	Estática / CSS	Media	Código fuente en src/, layout.tsx, tokens.css y CuadrillaDetailPage.module.css	Búsqueda regex de emojis, next/font/google y border-radius	0 emojis en src/, 0 imports de next/font/google, esquinas rectas 0px	Verificado mediante scripts estáticos (EMOJI_CHECK_DONE, OK: sin Google Fonts) y revisión CSS	APROBADO	02/12/2026 20:40	N/A	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-15	Verificación de infraestructura PWA: headers de public/sw.js (Service-Worker-Allowed: /terreno) y manifest.webmanifest	Infraestructura PWA	Sistema / HTTP	Media	Servidor Next.js productivo compilado ejecutándose en puerto 3002	GET /terreno/sw.js y GET /terreno/manifest.webmanifest	sw.js con Service-Worker-Allowed: /terreno y Cache-Control: no-cache; manifest válido en es-CL	Verificado en vivo con curl: ambos endpoints retornan 200 OK con headers y JSON esperados	APROBADO	02/12/2026 20:43	N/A	feat(cuadrilla): integrar botón destacado de llegada a terreno y panel activo (H42)
CP-H42-PWA-16	Manual de usuario H42 con secciones obligatorias de comportamiento sin conexión y permisos GPS (AGENTS.md §5)	Documentación	Documental	Media	Archivo docs/manuals/H42-reporte-llegada-cuadrilla.md	Revisión estructural frente a AGENTS.md §5 y textos reales de UI	Incluye propósito, permisos GPS (Permitir mientras la app está en uso), contingencia, pasos UI y sección Comportamiento sin Conexión	Manual completo de 65 líneas alineado con los textos reales de CuadrillaMisionDetailPage y ConnectionStatusBadge	APROBADO	02/12/2026 20:38	N/A	docs(cuadrilla): agregar manual H40 y actualizar manual H42, contratos API, componentes y matriz QA
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable

### 5.1 Suite completa y subconjunto dirigido de HU-42 (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada (`02/12/2026 20:39`):

```text
 Test Files  62 passed (62)
      Tests  336 passed (336)
   Start at  20:39:12
   Duration  12.58s (transform 7.22s, setup 15.93s, collect 30.10s, tests 25.85s, environment 76.71s, prepare 9.42s)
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

Salida observada (`02/12/2026 20:43`):

```text
 ✓ src/services/__tests__/offlineQueue.test.ts (7 tests) 31ms
 ✓ src/services/__tests__/misionesService.test.ts (34 tests) 56ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (8 tests) 125ms
 ✓ src/components/misiones/__tests__/MisionDetalleShared.test.tsx (7 tests) 349ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (16 tests) 861ms

 Test Files  5 passed (5)
      Tests  72 passed (72)
   Start at  20:43:10
   Duration  3.12s (transform 1.11s, setup 1.03s, collect 2.34s, tests 1.42s, environment 4.06s, prepare 573ms)
```

### 5.2 Ejecución filtrada por nombre de bloque (`npm test -- -t "..."`)

```bash
npm test -- -t "Reporte de Llegada a Terreno"
npm test -- -t "reportarLlegadaCuadrilla"
npm test -- -t "validarPayloadLlegadaMision"
npm test -- -t "REPORTAR_LLEGADA"
```

Salidas observadas (`02/12/2026 20:43 - 20:44`):

- `-t "Reporte de Llegada a Terreno"`: `1 passed | 61 skipped (62)` test files, `4 passed | 332 skipped (336)` tests (`16.07s`).
- `-t "reportarLlegadaCuadrilla"`: `2 passed | 60 skipped (62)` test files, `6 passed | 330 skipped (336)` tests (`10.37s`).
- `-t "validarPayloadLlegadaMision"`: `1 passed | 61 skipped (62)` test files, `3 passed | 333 skipped (336)` tests (`8.69s`).
- `-t "REPORTAR_LLEGADA"`: `1 passed | 61 skipped (62)` test files, `1 passed | 335 skipped (336)` tests (`9.60s`).

### 5.3 Verificación de tipos TypeScript, ESLint y Build de producción

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Salidas observadas (`02/12/2026 20:39 - 20:40`):

- `npx tsc --noEmit`: exit code `0` (`0` errores).
- `npm run lint`: exit code `0` (`0` errores, `0` advertencias).
- `npm run build` (Next.js `16.3.4` Webpack): exit code `0`, `✓ Compiled successfully in 5.9s`, `✓ Finished TypeScript in 3.2s`, `✓ Generating static pages using 11 workers (8/8) in 517ms`, generando las rutas `/`, `/_not-found`, `/cuadrilla/misiones`, `/cuadrilla/misiones/[id]`, `/login`, `/manifest.webmanifest`, `/patrulla/misiones`, `/patrulla/misiones/[id]` y `/perfil`.

### 5.4 Verificaciones estáticas (`next/font/google`, emojis y `as never`)

```bash
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "as never" src/services/misionesService.ts
```

Salidas observadas:

- `OK: sin Google Fonts`
- `src/services/misionesService.ts:257: } as never,` (evidencia de `BUG-H42-PWA-04`).
- Búsqueda regex de emojis Unicode en `src/`: `EMOJI_CHECK_DONE` (`0` coincidencias).

### 5.5 Verificación HTTP en vivo contra el servidor compilado de `sgrai-pwa` (`http://localhost:3002`)

Iniciar el servidor productivo local en `http://localhost:3002`:

```bash
npx next start -p 3002
```

1. **Acceso sin cookie de sesión a detalle de misión de cuadrilla (esperado `307 Temporary Redirect`):**

```bash
curl -i -s "http://localhost:3002/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001"
```

Respuesta HTTP real observada:

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000001
Date: Wed, 02 Dec 2026 23:43:40 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

2. **Acceso autenticado con cookie `sgrai_auth_token` al detalle de cuadrilla (esperado `200 OK`):**

```bash
curl -i -s \
  -H "Cookie: sgrai_auth_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEifQ.sig" \
  "http://localhost:3002/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001"
```

Respuesta HTTP real observada:

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
```

3. **Reproducción del defecto `BUG-H42-PWA-03` (doble prefijo generado por `NuevaMisionBanner` en `CuadrillaMisionesPage`):**

```bash
curl -i -s \
  -H "Cookie: sgrai_auth_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEifQ.sig" \
  "http://localhost:3002/terreno/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000001"
```

Respuesta HTTP real observada:

```http
HTTP/1.1 404 Not Found
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
x-nextjs-cache: HIT
Content-Type: text/html; charset=utf-8
Content-Length: 11260
```

4. **Verificación de Service Worker y Web App Manifest:**

```bash
curl -i -s "http://localhost:3002/terreno/sw.js"
curl -i -s "http://localhost:3002/terreno/manifest.webmanifest"
```

Respuestas HTTP reales observadas:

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

5. **Comandos cURL de contrato para integración con `sgrai-api` (`http://localhost:4001`):**

*(Nota de entorno: durante la ejecución de esta auditoría sobre el cliente `sgrai-pwa`, el servicio externo `sgrai-api` en `localhost:4001` no se encontraba levantado — `curl: (7) Failed to connect to localhost:4001` — por lo que estos comandos replican exactamente el contrato `POST /api/misiones/{id}/llegada` validado contra `src/types/api-generated.d.ts` para las pruebas integradas de sistema).*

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
| **CA-1:** En la pantalla de misión activa de la PWA debe existir un botón destacado `'Llegada a Terreno'` | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `CuadrillaMisionesPage`) | Botón visible en `EN_CURSO` tras H40 (`CP-H42-PWA-01`, `CP-H42-PWA-02`); observado contraste `2.67:1` y enlace `404` desde banner | **Observado** | `CP-H42-PWA-01` .. `03`, `BUG-H42-PWA-03`, `BUG-H42-PWA-05` |
| **CA-2:** Al presionar el botón, solicitar coordenadas GPS actuales mediante Geolocation API | `sgrai-pwa` (`misionesService.obtenerCoordenadasGps`) | Implementación con alta precisión, fallback y contingencia (`CP-H42-PWA-06`); pendiente cobertura unitaria de `obtenerCoordenadasGps` y altura `48px` en contingencia | **Observado** | `CP-H42-PWA-05`, `CP-H42-PWA-06`, `BUG-H42-PWA-05`, `BUG-H42-PWA-06` |
| **CA-3:** Invocar `POST /api/misiones/{id}/llegada` enviando las coordenadas capturadas | `sgrai-pwa` (`reportarLlegadaCuadrilla`, `useConnectivity`) | Petición ejecutada online y diferida en `outbox`; pendiente corregir `fechaInicio`, manejo `409 COMPLETADA`/`422`, pérdida de bandera offline y uso de `as never` | **Observado** | `CP-H42-PWA-04`, `CP-H42-PWA-07`, `CP-H42-PWA-09`, `CP-H42-PWA-10`, `BUG-H42-PWA-01`, `BUG-H42-PWA-02`, `BUG-H42-PWA-04` |
| **CA-4:** Registrar hito `LLEGADA_TERRENO` en `mision_hito` con `CURRENT_TIMESTAMP`, latitud, longitud y usuario | `sgrai-api` (persistencia DB) + `sgrai-pwa` (`obtenerDetalleMision`, `MisionBitacoraTimeline`) | Persistencia en PostgreSQL/PostGIS corresponde a `sgrai-api`; la PWA consume respuesta `201` y mapea `LLEGADA_TERRENO` en bitácora | **Aprobado (PWA)** | `CP-H42-PWA-04`, `CP-H42-PWA-11` |
| **CA-5:** Actualizar `personal.ultima_ubicacion` y `ultima_actualizacion_ubicacion` de miembros de cuadrilla | `sgrai-api` (transacción DB) + `sgrai-pwa` (lectura DTO `miembrosActualizados`) | Actualización de tabla `personal` ejecutada en `sgrai-api`; la PWA persiste `miembrosActualizados` desde la respuesta `201` | **Aprobado (PWA)** | `CP-H42-PWA-04` |
| **CA-6:** Emitir notificación WebSocket `mision:hito_registrado` impactando línea de tiempo del Encargado (H23) | `sgrai-api` (emisión) + `sgrai-web` (H23) + `sgrai-pwa` (sincronización local) | Emisión de `mision:hito_registrado` hacia H23 corresponde a `sgrai-api`/`sgrai-web`; `sgrai-pwa` renderiza `MisionBitacoraTimeline` y escucha `mision:actualizada` | **Observado (PWA)** | `CP-H42-PWA-11`, `BUG-H42-PWA-06` |
| **CA-7:** El endpoint debe requerir el permiso RBAC `misiones:terreno:ejecutar` | `sgrai-api` (RBAC backend) + `sgrai-pwa` (`CuadrillaMisionDetailPage`, `misionesService`) | `CuadrillaMisionDetailPage` valida `esCuadrilla && tienePermiso('misiones:terreno:ejecutar')` y `reportarLlegadaCuadrilla` rechaza `403`; falta test UI en `EN_CURSO` sin permiso | **Observado** | `CP-H42-PWA-08`, `CP-H42-PWA-12`, `BUG-H42-PWA-06` |
| **Calidad, Build, Diseño Terreno y Documentación (`AGENTS.md`)** | `sgrai-pwa` | Build/lint/tsc en verde, Noto Sans local, `0` emojis y manual H42; pendiente corregir contraste/botón `44px`, `contratos-terreno.md` y matriz QA | **Observado** | `CP-H42-PWA-13` .. `16`, `BUG-H42-PWA-04`, `BUG-H42-PWA-05` |

