# Informe de Auditoría Técnica y Matriz de Casos de Prueba (QA): HU-40 — Aceptar Asignación de Incidente por Delegado de Cuadrilla (`sgrai-pwa`)

> **Documento Oficial de Aseguramiento de Calidad (QA) — Cliente Móvil de Terreno (PWA)**  
> **Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia.  
> **Repositorio Auditado:** `sgrai-pwa` (`web-app`).  
> **Módulo:** Operaciones de Terreno / Delegado de Cuadrilla (`/terreno/cuadrilla/misiones/[id]`, `NotificacionesTerrenoProvider`, `misionesService`, `useConnectivity`).  
> **Historia de Usuario:** HU-40 — *"Como Delegado de cuadrilla quiero aceptar la solicitud de asignación a un incidente desde el dispositivo móvil para confirmar que la cuadrilla se hará cargo de los trabajos, para notificar a la central de operaciones que la brigada inicia el desplazamiento y asume formalmente la atención de la emergencia."*  
> **Desarrollador Asignado:** `zetastormy`  
> **Responsable de Auditoría:** QA Lead — Proyecto SGRAI  
> **Rama Git Evaluada:** `feature/h40-cuadrilla-aceptar-asignacion`  
> **Entorno de Ejecución:** Linux, Node.js, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, IndexedDB (`idb` 8.0.2, `fake-indexeddb` 6.2.6), `openapi-fetch` 0.17.0, Socket.io Client 4.8.3, Vitest 3.2.7, React Testing Library 16.3.3, `sgrai-api` activo en `http://localhost:3001`.  
> **Fecha y Hora de Auditoría Inicial:** `02/12/2026 19:33 -03:00`  
> **Estado de Certificación:** **NO APROBADO (`4` Defectos Abiertos: `2` Altos, `2` Medios; `16` Casos Base Aprobados)**

---

## 1. Resumen Ejecutivo de Auditoría Técnica

Se efectuó la auditoría forense de código fuente, verificación de contratos OpenAPI frente al servicio `sgrai-api` en ejecución, validación estática y ejecución automatizada y de integración para la Historia de Usuario **HU-40** sobre la rama `feature/h40-cuadrilla-aceptar-asignacion` en el repositorio `sgrai-pwa` (`web-app`).

La implementación cubre el flujo principal de aceptación de asignación en la vista de detalle de cuadrilla (`src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx`), la extracción del componente compartido `MisionDespachoActionsCard` (`src/components/misiones/MisionDetalleShared.tsx`), la generalización de `aceptarMision` con validación de coordenadas GPS no bloqueantes y soporte Offline-First en IndexedDB (`src/services/misionesService.ts`, `src/hooks/useConnectivity.ts`), la homologación de notificaciones tipo Toast (`dedupKey`) y la documentación operativa (`docs/manuals/H40-aceptar-mision-cuadrilla.md`, `docs/api/contratos-terreno.md`, `docs/design/components.md`).

No obstante, la auditoría detectó **4 defectos técnicos reales** (2 de severidad Alta y 2 de severidad Media) que impiden aprobar el merge hacia `develop` hasta su corrección:

1. **`BUG-H40-PWA-01` (Alta):** Ausencia de filtrado por unidad asignada (`cuadrillaId` / `patrullaId`) y rol en `NotificacionesTerrenoContext.tsx` (`handleMisionAsignada`), provocando fugas de alertas entre cuadrillas o desde misiones de patrulla ante emisiones globales del servidor, además de mantener suscripciones y alertas activas para unidades desactivadas (`unidadActiva === false`, regresión de HU-82) y duplicar conexiones Socket.io junto a `useTerrenoSocket`.
2. **`BUG-H40-PWA-02` (Alta):** Emisión incondicional de acuses `notificacion:ack` y `PATCH /api/terreno/notificaciones/{id}/estado` con identificadores sintéticos no-UUID (`notif-...`) y sin permiso RBAC `misiones:terreno:verificar` cuando el operador es `DELEGADO_CUADRILLA`. En pruebas en vivo contra `sgrai-api`, dicha petición retorna `HTTP 403 Forbidden`, provocando que `notificacionesService.ts` encole mutaciones fallidas `ACK_NOTIFICACION` en IndexedDB (`outbox`) y altere el indicador `ConnectionStatusBadge`. Adicionalmente, `reconciliarMisiones` omite la reconciliación al reconectar para cuadrillas.
3. **`BUG-H40-PWA-03` (Media):** Desincronización de estado en UI tras recibir `409 Conflict` terminal (misión cancelada, rechazada o completada concurrentemente) en `CuadrillaMisionDetailPage`, manteniendo visible el estado `Despachada` y los botones de despacho pese a que `misionesService.ts` ya actualizó IndexedDB; sumado a la conservación de `fechaInicio` local del dispositivo y del sufijo `(Pendiente de sincronizar)` en `hitoAceptacion` al drenar un `409 Conflict` idempotente (`EN_CURSO`) en `useConnectivity.ts`.
4. **`BUG-H40-PWA-04` (Media):** Modificación manual de `src/types/api-generated.d.ts` contraviniendo `AGENTS.md` §3, declarando `data.mision.cuadrillaId` y `data.cuadrilla` como obligatorios en `AceptarMisionResponse` cuando el esquema OpenAPI vigente de `sgrai-api` los define como opcionales, además de mantener divergencias respecto a `http://localhost:3001/openapi.json`.

| Métrica de Verificación | Resultado Obtenido | Observación Técnica |
|---|---|---|
| **Total de Casos en Matriz (HU-40 PWA)** | **20** | `4` Defectos (`ABIERTO`) + `16` Casos Base (`APROBADO`) |
| **Defectos Abiertos por Severidad** | **4** (`2` Alta, `2` Media, `0` Crítica) | Bloqueantes para merge hacia `develop` |
| **Suite Global Vitest (`npm test`)** | **62 archivos / 300 tests aprobados** | Ejecución en `10.64s` sin regresiones en suites existentes |
| **Subconjunto Focalizado HU-40 (`npx vitest run`)** | **5 archivos / 51 tests aprobados** | `CuadrillaDetailPage` (`11`), `misionesService` (`21`), `useConnectivity` (`6`), `NotificacionesTerrenoContext` (`5`), `PatrullaDetailPage` (`8`) |
| **Verificación de Tipos (`npx tsc --noEmit`)** | **0 errores** (`exit code 0`) | Contrato OpenAPI con edición manual observada en `BUG-H40-PWA-04` |
| **Análisis Estático ESLint (`npm run lint`)** | **0 errores / 3 advertencias** | Las `3` advertencias pertenecen a `EvaluacionReporteCierreCard.tsx` (preexistentes en `develop`); `0` en archivos de HU-40 |
| **Build de Producción (`npm run build`)** | **Aprobado** (`exit code 0`) | Compilación Webpack (`13.4s`), TypeScript (`10.0s`) y `8/8` páginas generadas |
| **Verificación Noto Sans y Ausencia de Emojis** | **Aprobado** | `0` imports de `next/font/google`; `0` coincidencias de emojis en `src/` |

---

## 2. Registro Técnico de Defectos

### `BUG-H40-PWA-01`: Falta de Filtrado por Unidad y Estado Activo en `NotificacionesTerrenoContext.tsx` (Fuga Multi-Unidad y Regresión HU-82)
* **Severidad:** **Alta** (Seguridad Operativa / Integridad Multi-Unidad / Regresión HU-82)
* **Estado:** **ABIERTO**
* **Archivos Afectados:**
  * `src/context/NotificacionesTerrenoContext.tsx` (líneas 111–149 y 179–266)
  * `src/lib/socket/socketClient.ts` (líneas 21–87)
  * `src/app/(terreno)/layout.tsx` (líneas 21–24)
* **Descripción Técnica:**
  1. En `NotificacionesTerrenoContext.tsx`, el manejador `handleMisionAsignada` procesa cualquier evento `mision:asignada` recibido por el socket sin verificar coincidencia de `payload.cuadrillaId` (cuando `esCuadrilla === true`) ni `payload.patrullaId` (cuando `esPatrulla === true`) respecto a `usuario?.unidadId`, ni validar que `payload.tipoMision` corresponda al rol autenticado.
  2. La expresión de clasificación (líneas 117–120):
     `const esAsignacionCuadrilla = esCuadrilla || payload.tipoMision === 'ATENCION_CUADRILLA' || Boolean(payload.cuadrillaId);`
     fuerza la interpretación como asignación de cuadrilla cuando `esCuadrilla` es `true`, incluso si el evento corresponde a una misión `VERIFICACION` de patrulla o a otra cuadrilla (situación reproducible en `sgrai-api` cuando el servidor emite un broadcast global `io.emit("mision:asignada", payload)` en modo sin Redis). Como consecuencia, sobrescribe `cuadrillaId` con `usuario.unidadId`, activa alerta sonora/háptica, despliega `MisionAsignadaBanner`, persiste la misión ajena en IndexedDB y redirige a `/cuadrilla/misiones/{misionId}`.
  3. El `useEffect` de suscripción (línea 180) solo comprueba `if ((!esPatrulla && !esCuadrilla) || !usuario?.unidadId) return;` sin validar `unidadActiva`, por lo que una cuadrilla dada de baja lógica (`estadoAsignacion === 'DESACTIVADA'`, HU-82) continúa suscrita a `cuadrilla:{unidadId}` y recibiendo despachos con audio y vibración.
  4. Adicionalmente, `TerrenoLayout` mantiene dos conexiones Socket.io independientes por cliente (`useTerrenoSocket()` hacia `/socket.io` y `NotificacionesTerrenoProvider` vía `socketClient.ts` hacia `/socket.io/`), y `AuthContext.logout()` no invoca `desconectarSocket()` para limpiar `socketInstance` ante cambios de sesión sin recarga completa.
* **Resultado Esperado:** Ignorar todo evento `mision:asignada` cuyo `cuadrillaId` (o `patrullaId`) y `tipoMision` no correspondan a la unidad y rol del usuario activo; omitir la suscripción y alertas cuando `!unidadActiva`; y evitar fugas de conexión/token en el ciclo de sesión.

---

### `BUG-H40-PWA-02`: Emisión de Acuses `notificacion:ack` y `PATCH /api/terreno/notificaciones/{id}/estado` con ID Sintético y sin Permiso RBAC en Cuadrilla
* **Severidad:** **Alta** (RBAC / Consistencia de Cola `outbox` Offline-First)
* **Estado:** **ABIERTO**
* **Archivos Afectados:**
  * `src/context/NotificacionesTerrenoContext.tsx` (líneas 71–72, 113–115, 140 y 167)
  * `src/services/notificacionesService.ts` (líneas 80–215)
* **Descripción Técnica:**
  1. En `sgrai-api`, las asignaciones de cuadrilla (`asignarCuadrillaMisionService`) emiten `mision:asignada` sin campo `notificacionId`, dado que la tabla `notificaciones_mision` (migración `061_notificaciones_mision.ts`) modela exclusivamente notificaciones de patrulla y el endpoint `PATCH /api/terreno/notificaciones/{id}/estado` exige explícitamente el permiso RBAC `misiones:terreno:verificar` (ausente en el rol `DELEGADO_CUADRILLA`, que posee `recursos:leer`, `misiones:leer`, `reportes:crear` y `misiones:terreno:ejecutar`).
  2. Al recibir `mision:asignada` sin `notificacionId`, `NotificacionesTerrenoContext.tsx` (líneas 113–115) fabrica un identificador no-UUID (`notif-${payload.misionId}-${Date.now()}`) y dispara incondicionalmente `procesarMisionAsignada` (`emitirAckRecibida`) y `verMision` (`emitirAckLectura`).
  3. Ambos métodos envían `notificacion:ack` por WebSocket (rechazado por el backend al no ser UUID válido) y realizan fallback HTTP hacia `PATCH /api/terreno/notificaciones/notif-.../estado`, obteniendo `HTTP 403 Forbidden` (verificado en vivo contra `http://localhost:3001` con el usuario `andres.morales@valdivia.cl`).
  4. Como `enviarAckHttp` retorna `false` ante respuestas `403` o `400`, `emitirAckRecibida` y `emitirAckLectura` encolan acciones `ACK_NOTIFICACION` en IndexedDB `outbox`, contaminando la cola local y provocando que `ConnectionStatusBadge` muestre transitoriamente `"Sincronizando (N pendientes)..."` hasta que `useConnectivity` descarte las mutaciones como errores irrecuperables.
  5. Complementariamente, `reconciliarMisiones` (línea 72) retorna inmediatamente cuando `!esPatrulla`, impidiendo reconciliar misiones `DESPACHADA` pendientes mediante `sincronizarMisiones({ tipoMision: 'ATENCION_CUADRILLA', cuadrillaId })` tras cortes de red.
* **Resultado Esperado:** Omitir el envío y encolamiento de acuses `RECIBIDA`/`LEIDA` cuando el evento no incluya un `notificacionId` UUID válido o cuando el usuario no cuente con `misiones:terreno:verificar` (cuadrillas), e implementar reconciliación de despachos `ATENCION_CUADRILLA` al reconectar mediante `sincronizarMisiones`.

---

### `BUG-H40-PWA-03`: Estado Visual Desincronizado en `CuadrillaMisionDetailPage` ante `409 Conflict` Terminal y Metadatos Residuales tras Sincronización Idempotente
* **Severidad:** **Media** (Consistencia de Interfaz y Caché Offline-First)
* **Estado:** **ABIERTO**
* **Archivos Afectados:**
  * `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (líneas 214–255)
  * `src/services/misionesService.ts` (líneas 747–795)
  * `src/hooks/useConnectivity.ts` (líneas 207–272)
* **Descripción Técnica:**
  1. Cuando el Delegado de Cuadrilla intenta aceptar una misión que cambió concurrentemente a `CANCELADA`, `RECHAZADA` o `COMPLETADA` en el servidor, `aceptarMision` recibe `409 Conflict` sin `/EN_CURSO/i`, invoca `await obtenerDetalleMision(misionId)` (actualizando el registro en IndexedDB) y lanza `MisionServiceError(409, ...)`. Sin embargo, el bloque `catch (err)` de `handleAceptarAsignacion` en `CuadrillaMisionDetailPage` (líneas 243–251) solo asigna `errorAceptacion` y emite el toast de error, sin refrescar el estado React `mision` (`cargarDetalle(true)`), dejando en pantalla la etiqueta `Despachada` y los botones activos `Aceptar Asignación` y `Rechazar Misión` sobre una misión ya cerrada o cancelada.
  2. Cuando `useConnectivity.ts` (líneas 211–271) sincroniza una acción `ACEPTAR_MISION` desde `outbox` y el servidor responde `409 Conflict` idempotente (`/EN_CURSO/i`), `esExito` es `false`, por lo que omite consultar `obtenerDetalleMision(misionId)` y conserva en IndexedDB la `fechaInicio` generada por el reloj local del móvil y el texto `datosAdicionales.hitoAceptacion = 'Asignación Aceptada por Cuadrilla (Pendiente de sincronizar)'` a pesar de quedar `sincronizacionPendiente: false`. Un comportamiento equivalente ocurre en `misionesService.ts:766` ante `409 EN_CURSO` online cuando `misionBase.fechaInicio` es `null`.
* **Resultado Esperado:** Ante `MisionServiceError(409)` en `handleAceptarAsignacion`, sincronizar el estado React `mision` desde `obtenerMisionLocalPorId`/`cargarDetalle(true)` para reflejar el estado terminal real en la UI; y tras `409 EN_CURSO` idempotente (tanto en `useConnectivity` como en `aceptarMision`), reconciliar con `obtenerDetalleMision(misionId)` o normalizar `fechaInicio` del servidor y limpiar la glosa `(Pendiente de sincronizar)`.

---

### `BUG-H40-PWA-04`: Edición Manual de `src/types/api-generated.d.ts` con Divergencia de Opcionalidad y Esquemas frente a `sgrai-api`
* **Severidad:** **Media** (Contrato OpenAPI y Cumplimiento de Normativa `AGENTS.md §3`)
* **Estado:** **ABIERTO**
* **Archivos Afectados:**
  * `src/types/api-generated.d.ts` (líneas 3610–3665 y 13740–13805)
  * `src/services/__tests__/misionesService.test.ts` (líneas 164, 385, 803 y 973)
* **Descripción Técnica:**
  1. Contrariando la directriz obligatoria de `AGENTS.md §3` (*"Nunca escribir a mano tipos de request/response. Consumir siempre `src/types/api-generated.d.ts` generado automáticamente desde `sgrai-api`"*), el commit `04148de` modificó manualmente `src/types/api-generated.d.ts`.
  2. Al comparar `src/types/api-generated.d.ts` contra la salida real de `openapi-typescript http://localhost:3001/openapi.json` sobre el servidor `sgrai-api` en la misma rama `feature/h40-cuadrilla-aceptar-asignacion`, se verificó que la edición manual declaró `data.mision.cuadrillaId: string | null` y `data.cuadrilla: { ... } | null` como propiedades **obligatorias** en `AceptarMisionResponse`, mientras el contrato OpenAPI oficial las define como **opcionales** (`cuadrillaId?: string | null` y `cuadrilla?: { ... } | null`) porque el flujo `VERIFICACION` de patrulla no las incluye en la respuesta JSON.
  3. Esta discrepancia forzó a insertar `cuadrilla: null` de forma artificial en 4 mocks de pruebas de patrulla en `src/services/__tests__/misionesService.test.ts` para evitar errores de compilación TypeScript, además de restringir manualmente `incidente.prioridad` a enum literal frente a `prioridad?: string` en `/openapi.json` y dejar desactualizados otros tipos de incidentes y reportes del contrato vigente.
* **Resultado Esperado:** Regenerar `src/types/api-generated.d.ts` exclusivamente mediante `npm run api:generate` contra `sgrai-api` en ejecución, eliminando modificaciones manuales sobre el archivo generado y ajustando cualquier mock dependiente de campos artificialmente obligatorios.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|:---:|:---:|:---:|---|
| `BUG-H40-PWA-01` | Aislamiento por `cuadrillaId`/`patrullaId`, bloqueo en cuadrilla desactivada (HU-82) y consolidación de Socket.io en `NotificacionesTerrenoContext` | Seguridad / Tiempo Real | Integración / Contexto | Alta | Operador `DELEGADO_CUADRILLA` activo (`unidadId: cuad-A`) o desactivado (`unidadActiva: false`) conectado a `NotificacionesTerrenoProvider` | Evento `mision:asignada` dirigido a `cuad-B` o `VERIFICACION` de patrulla, o sesión con `unidadActiva: false` | Descartar alertas de otras unidades/roles, omitir suscripción si `!unidadActiva` y mantener conexión única limpia al cerrar sesión | `handleMisionAsignada` procesa alertas ajenas sobrescribiendo `cuadrillaId`; `useEffect` no valida `unidadActiva`; coexisten 2 conexiones Socket.io | ABIERTO | 02/12/2026 19:33 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H40-PWA-02` | Omisión de acuses `ACK_NOTIFICACION` con ID sintético y sin permiso `misiones:terreno:verificar` en cuadrilla, y reconciliación al reconectar | RBAC / Offline-First | Integración / Servicio | Alta | Sesión `DELEGADO_CUADRILLA` (`andres.morales@valdivia.cl`) sin permiso `misiones:terreno:verificar` recibiendo `mision:asignada` sin `notificacionId` | `PATCH /api/terreno/notificaciones/notif-f4140000-.../estado` con `{"estado":"RECIBIDA"}` y reconexión en `NotificacionesTerrenoContext` | No emitir `notificacion:ack` ni `PATCH` HTTP sin UUID válido y permiso; no encolar `ACK_NOTIFICACION` en `outbox`; reconciliar asignaciones de cuadrilla al volver señal | El backend responde `HTTP 403 Forbidden`, `enviarAckHttp` retorna `false` y encola `ACK_NOTIFICACION` en `outbox`; `reconciliarMisiones` omite cuadrillas | ABIERTO | 02/12/2026 19:33 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H40-PWA-03` | Refresco automático de UI ante conflicto terminal `409` y reconciliación de `fechaInicio`/`hitoAceptacion` tras `409 EN_CURSO` en `outbox` | Consistencia UI / Offline | Componente / Hook | Media | Misión `DESPACHADA` en UI cancelada/cerrada en servidor (`409` terminal) o misión aceptada offline sincronizada con `409 EN_CURSO` | `MisionServiceError(409)` en `CuadrillaMisionDetailPage` y respuesta `409` (`/EN_CURSO/i`) en `useConnectivity.sincronizar()` | Recargar el detalle en UI para retirar botones de despacho ante `409` terminal; consultar `obtenerDetalleMision` o limpiar `(Pendiente de sincronizar)` en `409 EN_CURSO` | La UI permanece mostrando `Despachada` y botones activos tras `409` terminal; `useConnectivity` conserva `fechaInicio` local y sufijo `(Pendiente de sincronizar)` | ABIERTO | 02/12/2026 19:33 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H40-PWA-04` | Regeneración automática de `src/types/api-generated.d.ts` desde OpenAPI oficial de `sgrai-api` sin ediciones manuales | Contrato OpenAPI / Tipado | Estática / Integración | Media | Servidor `sgrai-api` activo en `http://localhost:3001/openapi.json` y cliente `src/types/api-generated.d.ts` | Comparación `npx openapi-typescript http://localhost:3001/openapi.json` vs `src/types/api-generated.d.ts` | Tipos `cuadrillaId?`, `cuadrilla?` y `incidente.prioridad` generados automáticamente coincidiendo 1:1 con `/openapi.json` | `api-generated.d.ts` fue editado manualmente marcando `cuadrillaId` y `cuadrilla` como obligatorios y manteniendo divergencias frente al esquema vivo | ABIERTO | 02/12/2026 19:33 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H40-PWA-01` | Renderizado de ficha de incidente y botón principal `'Aceptar Asignación'` junto a `'Rechazar Misión'` en estado `DESPACHADA` | Funcional / UI (CA-1, CA-2) | Componente / Integración | Crítica | Misión `70000000-0000-4000-8000-000000000001` en estado `DESPACHADA`, `esCuadrilla: true`, `unidadActiva: true` y permiso `misiones:terreno:ejecutar` | Renderizado de `CuadrillaMisionDetailPage` con `misionDespachada` (`INC-2026-0001`) | Muestra ficha de incidente, tarjeta `Acciones de Despacho` con botones `Aceptar Asignación` y `Rechazar Misión`, manteniendo oculto `formularios-reporte-tecnico` | Ambos botones renderizados y accesibles; sección `formularios-reporte-tecnico` ausente en DOM mientras permanece `DESPACHADA` | APROBADO | 02/12/2026 19:33 | N/A | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-02` | Ocultamiento de `'Aceptar Asignación'` cuando falta el permiso RBAC `misiones:terreno:ejecutar` o la cuadrilla está desactivada (`unidadActiva: false`) | Seguridad / RBAC (CA-2, CA-7) | Componente / UI | Crítica | Misión `DESPACHADA` con `unidadActiva: false` (`DESACTIVADA`) o sin permiso `misiones:terreno:ejecutar` | Renderizado de `CuadrillaMisionDetailPage` en modo `DESACTIVADA` o `tienePermiso: () => false` | El botón `Aceptar Asignación` no debe renderizarse en el DOM | `queryByRole('button', { name: /Aceptar Asignación/i })` retorna `null` en ambos escenarios | APROBADO | 02/12/2026 19:33 | N/A | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-03` | Invocación online a `POST /api/misiones/{id}/aceptar` para cuadrilla y actualización local a `EN_CURSO`, `EN_MISION`, `EN_ATENCION` y `fechaInicio` | Funcional / Integración (CA-3, CA-4) | Servicio / API Client | Crítica | `navigator.onLine = true`, misión `ATENCION_CUADRILLA` en `DESPACHADA` | `aceptarMision(id, { misionActual, tipoUnidad: 'cuadrilla', coordenadas: { latitud: -39.819588, longitud: -73.245209 } })` | Invoca `apiClient.POST('/api/misiones/{id}/aceptar')`, guarda `estado: 'EN_CURSO'`, `fechaInicio`, `estadoCuadrilla: 'EN_MISION'`, `estadoIncidente: 'EN_ATENCION'` y `hitoAceptacion: 'Asignación Aceptada por Cuadrilla'` sin encolar | Petición ejecutada con payload tipado, retornando `enColaOffline: false` y estados canónicos persistidos en IndexedDB | APROBADO | 02/12/2026 19:33 | N/A | feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40) |
| `CP-H40-PWA-04` | Transición de vista a `'Faena en Curso'`, estados canónicos, etiqueta `'Inicio de trayecto'`, Toast `'Asignación aceptada'` y habilitación de reportes/evidencia | Funcional / UI (CA-6) | Componente / Integración | Crítica | Misión `DESPACHADA` y servicio `aceptarMision` respondiendo `200 OK` | Clic en botón `Aceptar Asignación` dentro de `CuadrillaMisionDetailPage` con `ToastProvider` | Oculta botones de despacho, muestra `Faena en Curso`, `En curso`, `En misión`, `En atención`, `Inicio de trayecto`, Toast `Asignación aceptada` y habilita `formularios-reporte-tecnico` y `Evidencia Multimedia` | Todos los textos, estados canónicos, toast y módulos técnicos post-aceptación verificados en DOM tras el clic | APROBADO | 02/12/2026 19:33 | N/A | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-05` | Captura GPS no bloqueante (`obtenerCoordenadasOpcionales`) y sanitización de rango WGS84 (`validarPayloadAceptarMision`) antes de enviar/encolar | Robustez / Contrato | Servicio / Unitaria | Alta | Dispositivo sin API `geolocation` o coordenadas fuera de rango WGS84 | `validarPayloadAceptarMision({ latitud: 999, longitud: -73.24 })` y `obtenerCoordenadasOpcionales(10)` | Descarta coordenadas inválidas retornando `{}` y resuelve `{}` tras timeout sin bloquear el flujo de aceptación | Retorna `{}` de forma segura tanto en latitud fuera de rango como ante ausencia/demora de GPS | APROBADO | 02/12/2026 19:33 | N/A | feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40) |
| `CP-H40-PWA-06` | Aceptación optimista en modo offline persistiendo `EN_CURSO` en IndexedDB, encolando `ACEPTAR_MISION` y limpiando aviso al sincronizar | Offline-First / Persistencia | Servicio / Componente | Crítica | `navigator.onLine = false` y misión `DESPACHADA` disponible en caché | Clic en `Aceptar Asignación` offline y evento posterior `window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'))` | Persiste `EN_CURSO`, `estadoCuadrilla: 'EN_MISION'`, `estadoIncidente: 'EN_ATENCION'`, `sincronizacionPendiente: true`, encola `ACEPTAR_MISION`, muestra toast `Guardado sin conexión` y remueve `Pendiente de sincronizar` tras sync | Encolamiento verificado en `outbox`, toast de advertencia y banner offline desplegados y removidos limpiamente al sincronizar | APROBADO | 02/12/2026 19:33 | N/A | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-07` | Drenaje de acción `ACEPTAR_MISION` en `useConnectivity` actualizando `fechaInicio`, `estadoCuadrilla` y `estadoIncidente` desde respuesta `200 OK` | Offline-First / Sincronización | Hook / IndexedDB | Crítica | Acción `ACEPTAR_MISION` en `outbox` y `navigator.onLine = true` | `useConnectivity.sincronizar()` con respuesta `200` incluyendo `mision.fechaInicio`, `cuadrilla.estado: 'EN_MISION'`, `incidente.estado: 'EN_ATENCION'`, `hito.descripcion` | Ejecuta `POST /api/misiones/{id}/aceptar`, elimina ítem de `outbox` y actualiza IndexedDB con `sincronizacionPendiente: false` y datos del servidor | Acción procesada y persistida con `fechaInicio: '2026-11-22T14:00:00.000Z'` y estados canónicos de cuadrilla e incidente | APROBADO | 02/12/2026 19:33 | N/A | feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40) |
| `CP-H40-PWA-08` | Manejo idempotente ante `409 Conflict` confirmando estado `EN_CURSO` con Toast informativo `'Misión ya en curso'` sin encolar en `outbox` | Concurrencia / Idempotencia | Servicio / Componente | Alta | Misión ya aceptada concurrentemente (`EN_CURSO`) en servidor | `aceptarMision` y clic en UI recibiendo `409` (`"La misión ya se encuentra en estado EN_CURSO."`) | Retorna `yaAceptadaPreviamente: true`, `estado: 'EN_CURSO'`, `EN_MISION`, `EN_ATENCION`, despliega `Faena en Curso` y Toast `Misión ya en curso` sin encolar | Transición idempotente verificada en servicio y componente sin inserción en `outbox` | APROBADO | 02/12/2026 19:33 | N/A | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-09` | Rechazo controlado ante `403 Forbidden` o `409` terminal sin encolar en `outbox`, manteniendo alerta accesible en pantalla | Seguridad / Manejo de Errores | Servicio / Componente | Alta | Respuesta HTTP `403` o `409` con estado terminal (`RECHAZADA`) | `aceptarMision` con `403`/`409` y clic en `CuadrillaMisionDetailPage` con `MisionServiceError(403)` | Lanza `MisionServiceError`, no encola en `outbox`, muestra toast `No se pudo aceptar la asignación` y preserva alerta `role="alert"` sin pasar a `Faena en Curso` | Excepción lanzada, `encolarAccionOutbox` no invocado y UI permanece fuera de `Faena en Curso` | APROBADO | 02/12/2026 19:33 | N/A | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-10` | Verificación en vivo de contrato HTTP, validación y RBAC en `POST /api/misiones/{id}/aceptar` contra `sgrai-api` (`:3001`) | Seguridad / Contrato API (CA-3, CA-7) | Integración / Sistema | Crítica | Servidor `sgrai-api` activo en `http://localhost:3001` con usuarios `andres.morales@valdivia.cl`, `matias.patrulla@valdivia.cl`, `callcenter@valdivia.cl` y `admin@valdivia.cl` | Peticiones `POST /api/misiones/{id}/aceptar`: sin token (`401`), UUID inválido (`400`), `latitud: 999` (`400`), UUID inexistente (`404`), `CALL_CENTER` (`403`), `PATRULLA` (`403`), otra cuadrilla (`403`), `EN_CURSO` (`409`), incidente `RESUELTO` (`409`) | Aplicación estricta de JWT (`401`), Zod (`400`), existencia (`404`), RBAC `misiones:terreno:ejecutar` y pertenencia a cuadrilla (`403`) e invariantes de estado (`409`) | Todas las 9 peticiones cURL respondieron con los códigos HTTP y mensajes JSON exactos esperados | APROBADO | 02/12/2026 19:33 | N/A | feat(api): actualizar tipos OpenAPI para aceptacion de mision de cuadrilla (H40) |
| `CP-H40-PWA-11` | Protección perimetral en `src/proxy.ts` redirigiendo rutas protegidas de cuadrilla hacia `/terreno/login` sin cookie `sgrai_auth_token` | Seguridad / Perímetro | Sistema / Middleware | Alta | Build productivo compilado (`npm run build`) y servido vía `next start` | `GET /terreno/login` y `GET /terreno/cuadrilla/misiones/f4140000-0000-4000-8000-000000000001` sin cookie | `/terreno/login` responde `HTTP 200 OK` y la ruta protegida responde `HTTP 307 Temporary Redirect` con `location: /terreno/login?returnUrl=...` | Respuestas `200 OK` y `307 Temporary Redirect` hacia `/terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Ff4140000-0000-4000-8000-000000000001` verificadas | APROBADO | 02/12/2026 19:33 | N/A | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-12` | Cumplimiento de ergonomía táctil Flat UI (`min-height: 56px`, `border-radius: 0px`), uso exclusivo de `lucide-react` y ausencia total de emojis | Usabilidad / Diseño Terreno | Estática / CSS / UI | Media | Estilos en `MisionDetailLayout.module.css`, componente `CuadrillaMisionDetailPage` y árbol `src/` | Inspección de `.actionPrimaryButton`, prueba DOM `emojiRegex` y `rg` Unicode en `src/` | Altura mínima `>= 48px` (`56px`), esquinas rectas a `0px`, cero emojis en `src/` y cero advertencias en código de HU-40 | `.actionPrimaryButton` posee `min-height: 56px` y `border-radius: 0px`; `rg` retorna `NO_EMOJIS_IN_SRC` | APROBADO | 02/12/2026 19:33 | N/A | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-13` | Auto-alojamiento de tipografía Noto Sans (`next/font/local`), verificación TypeScript (`tsc --noEmit`), ESLint (`npm run lint`) y build (`npm run build`) | Estática / Build | Sistema | Crítica | Rama `feature/h40-cuadrilla-aceptar-asignacion` actualizada | `grep -rn "next/font/google" src`, `npx tsc --noEmit`, `npm run lint`, `npm run build` | `0` usos de `next/font/google`, `0` errores TS, `0` errores ESLint y build productivo limpio con salida standalone/webpack | `OK: sin Google Fonts`, `tsc --noEmit` exit `0`, `npm run lint` (`0` errors, `3` warnings preexistentes en `EvaluacionReporteCierreCard.tsx`), `npm run build` exit `0` (`8/8` rutas) | APROBADO | 02/12/2026 19:33 | N/A | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-14` | Ejecución completa de la suite Vitest verificando ausencia de regresiones en flujos de Patrulla (`H36`), Cuadrilla (`H41`/`H68`) y conectividad | Regresión / Automatización | Unitaria / Integración | Alta | Suite completa de `sgrai-pwa` (`62` archivos) | `npm test` y ejecución focalizada de `PatrullaDetailPage.test.tsx`, `CuadrillaDetailPage.test.tsx`, `misionesService.test.ts`, `useConnectivity.test.ts` | `100%` de pruebas aprobadas incluyendo toast homologado en `PatrullaDetailPage` | `62/62` archivos y `300/300` pruebas globales aprobadas (`10.64s`); `5/5` suites focalizadas (`51/51` tests) aprobadas | APROBADO | 02/12/2026 19:33 | N/A | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-15` | Revisión de manual de usuario (`H40-aceptar-mision-cuadrilla.md`) y documentación técnica (`contratos-terreno.md`, `components.md`, `H40` plan) | Documentación (`AGENTS.md §5`) | Documentación | Media | Documentación agregada en `docs/` | Revisión de `docs/manuals/H40-aceptar-mision-cuadrilla.md`, `docs/api/contratos-terreno.md` (§2.1.b) y `docs/design/components.md` (§7) | Inclusión obligatoria de sección `Comportamiento sin Conexión`, permisos GPS/RBAC (`misiones:terreno:ejecutar`), contrato HTTP y componentes compartidos | Secciones obligatorias completas y consistentes con textos de interfaz y endpoints | APROBADO | 02/12/2026 19:33 | N/A | docs(cuadrilla): agregar manual de usuario H40 y actualizar contratos API, componentes y matriz QA |
| `CP-H40-PWA-16` | Suscripción de sala `cuadrilla:{id}` en `NotificacionesTerrenoContext` (prueba unitaria con mocks) y redirección de `"Ver Misión"` a `/cuadrilla/misiones/{id}` | Tiempo Real / Unitaria | Contexto / Componente | Alta | `NotificacionesTerrenoProvider` con `esCuadrilla: true`, `unidadId: 'cuadrilla-uuid-555'` y mocks de `socketClient` y `notificacionesService` | Emisión simulada de `mision:asignada` (`ATENCION_CUADRILLA`) y clic en `btn-ver-mision-banner` | Invoca `unirseASalaCuadrilla`, muestra código `MIS-2026-0005` y afectación en banner, navega a `/cuadrilla/misiones/{id}` y llama `salirDeSalaCuadrilla` al desmontar | Prueba unitaria mockeada `H40: suscribe a sala cuadrilla:{id}` aprobada en `NotificacionesTerrenoContext.test.tsx` (hallazgos reales registrados en `BUG-H40-PWA-01` y `02`) | APROBADO | 02/12/2026 19:33 | N/A | feat(realtime): habilitar alertas de mision asignada para cuadrilla en NotificacionesTerrenoProvider (H40) |

---

## 4. Bloque TSV para Google Sheets

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H40-PWA-01	Aislamiento por cuadrillaId/patrullaId, bloqueo en cuadrilla desactivada (HU-82) y consolidación de Socket.io en NotificacionesTerrenoContext	Seguridad / Tiempo Real	Integración / Contexto	Alta	Operador DELEGADO_CUADRILLA activo (unidadId: cuad-A) o desactivado (unidadActiva: false) conectado a NotificacionesTerrenoProvider	Evento mision:asignada dirigido a cuad-B o VERIFICACION de patrulla, o sesión con unidadActiva: false	Descartar alertas de otras unidades/roles, omitir suscripción si !unidadActiva y mantener conexión única limpia al cerrar sesión	handleMisionAsignada procesa alertas ajenas sobrescribiendo cuadrillaId; useEffect no valida unidadActiva; coexisten 2 conexiones Socket.io	ABIERTO	02/12/2026 19:33	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H40-PWA-02	Omisión de acuses ACK_NOTIFICACION con ID sintético y sin permiso misiones:terreno:verificar en cuadrilla, y reconciliación al reconectar	RBAC / Offline-First	Integración / Servicio	Alta	Sesión DELEGADO_CUADRILLA (andres.morales@valdivia.cl) sin permiso misiones:terreno:verificar recibiendo mision:asignada sin notificacionId	PATCH /api/terreno/notificaciones/notif-f4140000-.../estado con {"estado":"RECIBIDA"} y reconexión en NotificacionesTerrenoContext	No emitir notificacion:ack ni PATCH HTTP sin UUID válido y permiso; no encolar ACK_NOTIFICACION en outbox; reconciliar asignaciones de cuadrilla al volver señal	El backend responde HTTP 403 Forbidden, enviarAckHttp retorna false y encola ACK_NOTIFICACION en outbox; reconciliarMisiones omite cuadrillas	ABIERTO	02/12/2026 19:33	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H40-PWA-03	Refresco automático de UI ante conflicto terminal 409 y reconciliación de fechaInicio/hitoAceptacion tras 409 EN_CURSO en outbox	Consistencia UI / Offline	Componente / Hook	Media	Misión DESPACHADA en UI cancelada/cerrada en servidor (409 terminal) o misión aceptada offline sincronizada con 409 EN_CURSO	MisionServiceError(409) en CuadrillaMisionDetailPage y respuesta 409 (/EN_CURSO/i) en useConnectivity.sincronizar()	Recargar el detalle en UI para retirar botones de despacho ante 409 terminal; consultar obtenerDetalleMision o limpiar (Pendiente de sincronizar) en 409 EN_CURSO	La UI permanece mostrando Despachada y botones activos tras 409 terminal; useConnectivity conserva fechaInicio local y sufijo (Pendiente de sincronizar)	ABIERTO	02/12/2026 19:33	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H40-PWA-04	Regeneración automática de src/types/api-generated.d.ts desde OpenAPI oficial de sgrai-api sin ediciones manuales	Contrato OpenAPI / Tipado	Estática / Integración	Media	Servidor sgrai-api activo en http://localhost:3001/openapi.json y cliente src/types/api-generated.d.ts	Comparación npx openapi-typescript http://localhost:3001/openapi.json vs src/types/api-generated.d.ts	Tipos cuadrillaId?, cuadrilla? y incidente.prioridad generados automáticamente coincidiendo 1:1 con /openapi.json	api-generated.d.ts fue editado manualmente marcando cuadrillaId y cuadrilla como obligatorios y manteniendo divergencias frente al esquema vivo	ABIERTO	02/12/2026 19:33	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H40-PWA-01	Renderizado de ficha de incidente y botón principal 'Aceptar Asignación' junto a 'Rechazar Misión' en estado DESPACHADA	Funcional / UI (CA-1, CA-2)	Componente / Integración	Crítica	Misión 70000000-0000-4000-8000-000000000001 en estado DESPACHADA, esCuadrilla: true, unidadActiva: true y permiso misiones:terreno:ejecutar	Renderizado de CuadrillaMisionDetailPage con misionDespachada (INC-2026-0001)	Muestra ficha de incidente, tarjeta Acciones de Despacho con botones Aceptar Asignación y Rechazar Misión, manteniendo oculto formularios-reporte-tecnico	Ambos botones renderizados y accesibles; sección formularios-reporte-tecnico ausente en DOM mientras permanece DESPACHADA	APROBADO	02/12/2026 19:33	N/A	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-02	Ocultamiento de 'Aceptar Asignación' cuando falta el permiso RBAC misiones:terreno:ejecutar o la cuadrilla está desactivada (unidadActiva: false)	Seguridad / RBAC (CA-2, CA-7)	Componente / UI	Crítica	Misión DESPACHADA con unidadActiva: false (DESACTIVADA) o sin permiso misiones:terreno:ejecutar	Renderizado de CuadrillaMisionDetailPage en modo DESACTIVADA o tienePermiso: () => false	El botón Aceptar Asignación no debe renderizarse en el DOM	queryByRole('button', { name: /Aceptar Asignación/i }) retorna null en ambos escenarios	APROBADO	02/12/2026 19:33	N/A	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-03	Invocación online a POST /api/misiones/{id}/aceptar para cuadrilla y actualización local a EN_CURSO, EN_MISION, EN_ATENCION y fechaInicio	Funcional / Integración (CA-3, CA-4)	Servicio / API Client	Crítica	navigator.onLine = true, misión ATENCION_CUADRILLA en DESPACHADA	aceptarMision(id, { misionActual, tipoUnidad: 'cuadrilla', coordenadas: { latitud: -39.819588, longitud: -73.245209 } })	Invoca apiClient.POST('/api/misiones/{id}/aceptar'), guarda estado: 'EN_CURSO', fechaInicio, estadoCuadrilla: 'EN_MISION', estadoIncidente: 'EN_ATENCION' y hitoAceptacion: 'Asignación Aceptada por Cuadrilla' sin encolar	Petición ejecutada con payload tipado, retornando enColaOffline: false y estados canónicos persistidos en IndexedDB	APROBADO	02/12/2026 19:33	N/A	feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40)
CP-H40-PWA-04	Transición de vista a 'Faena en Curso', estados canónicos, etiqueta 'Inicio de trayecto', Toast 'Asignación aceptada' y habilitación de reportes/evidencia	Funcional / UI (CA-6)	Componente / Integración	Crítica	Misión DESPACHADA y servicio aceptarMision respondiendo 200 OK	Clic en botón Aceptar Asignación dentro de CuadrillaMisionDetailPage con ToastProvider	Oculta botones de despacho, muestra Faena en Curso, En curso, En misión, En atención, Inicio de trayecto, Toast Asignación aceptada y habilita formularios-reporte-tecnico y Evidencia Multimedia	Todos los textos, estados canónicos, toast y módulos técnicos post-aceptación verificados en DOM tras el clic	APROBADO	02/12/2026 19:33	N/A	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-05	Captura GPS no bloqueante (obtenerCoordenadasOpcionales) y sanitización de rango WGS84 (validarPayloadAceptarMision) antes de enviar/encolar	Robustez / Contrato	Servicio / Unitaria	Alta	Dispositivo sin API geolocation o coordenadas fuera de rango WGS84	validarPayloadAceptarMision({ latitud: 999, longitud: -73.24 }) y obtenerCoordenadasOpcionales(10)	Descarta coordenadas inválidas retornando {} y resuelve {} tras timeout sin bloquear el flujo de aceptación	Retorna {} de forma segura tanto en latitud fuera de rango como ante ausencia/demora de GPS	APROBADO	02/12/2026 19:33	N/A	feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40)
CP-H40-PWA-06	Aceptación optimista en modo offline persistiendo EN_CURSO en IndexedDB, encolando ACEPTAR_MISION y limpiando aviso al sincronizar	Offline-First / Persistencia	Servicio / Componente	Crítica	navigator.onLine = false y misión DESPACHADA disponible en caché	Clic en Aceptar Asignación offline y evento posterior window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'))	Persiste EN_CURSO, estadoCuadrilla: 'EN_MISION', estadoIncidente: 'EN_ATENCION', sincronizacionPendiente: true, encola ACEPTAR_MISION, muestra toast Guardado sin conexión y remueve Pendiente de sincronizar tras sync	Encolamiento verificado en outbox, toast de advertencia y banner offline desplegados y removidos limpiamente al sincronizar	APROBADO	02/12/2026 19:33	N/A	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-07	Drenaje de acción ACEPTAR_MISION en useConnectivity actualizando fechaInicio, estadoCuadrilla y estadoIncidente desde respuesta 200 OK	Offline-First / Sincronización	Hook / IndexedDB	Crítica	Acción ACEPTAR_MISION en outbox y navigator.onLine = true	useConnectivity.sincronizar() con respuesta 200 incluyendo mision.fechaInicio, cuadrilla.estado: 'EN_MISION', incidente.estado: 'EN_ATENCION', hito.descripcion	Ejecuta POST /api/misiones/{id}/aceptar, elimina ítem de outbox y actualiza IndexedDB con sincronizacionPendiente: false y datos del servidor	Acción procesada y persistida con fechaInicio: '2026-11-22T14:00:00.000Z' y estados canónicos de cuadrilla e incidente	APROBADO	02/12/2026 19:33	N/A	feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40)
CP-H40-PWA-08	Manejo idempotente ante 409 Conflict confirmando estado EN_CURSO con Toast informativo 'Misión ya en curso' sin encolar en outbox	Concurrencia / Idempotencia	Servicio / Componente	Alta	Misión ya aceptada concurrentemente (EN_CURSO) en servidor	aceptarMision y clic en UI recibiendo 409 ("La misión ya se encuentra en estado EN_CURSO.")	Retorna yaAceptadaPreviamente: true, estado: 'EN_CURSO', EN_MISION, EN_ATENCION, despliega Faena en Curso y Toast Misión ya en curso sin encolar	Transición idempotente verificada en servicio y componente sin inserción en outbox	APROBADO	02/12/2026 19:33	N/A	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-09	Rechazo controlado ante 403 Forbidden o 409 terminal sin encolar en outbox, manteniendo alerta accesible en pantalla	Seguridad / Manejo de Errores	Servicio / Componente	Alta	Respuesta HTTP 403 o 409 con estado terminal (RECHAZADA)	aceptarMision con 403/409 y clic en CuadrillaMisionDetailPage con MisionServiceError(403)	Lanza MisionServiceError, no encola en outbox, muestra toast No se pudo aceptar la asignación y preserva alerta role="alert" sin pasar a Faena en Curso	Excepción lanzada, encolarAccionOutbox no invocado y UI permanece fuera de Faena en Curso	APROBADO	02/12/2026 19:33	N/A	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-10	Verificación en vivo de contrato HTTP, validación y RBAC en POST /api/misiones/{id}/aceptar contra sgrai-api (:3001)	Seguridad / Contrato API (CA-3, CA-7)	Integración / Sistema	Crítica	Servidor sgrai-api activo en http://localhost:3001 con usuarios andres.morales@valdivia.cl, matias.patrulla@valdivia.cl, callcenter@valdivia.cl y admin@valdivia.cl	Peticiones POST /api/misiones/{id}/aceptar: sin token (401), UUID inválido (400), latitud: 999 (400), UUID inexistente (404), CALL_CENTER (403), PATRULLA (403), otra cuadrilla (403), EN_CURSO (409), incidente RESUELTO (409)	Aplicación estricta de JWT (401), Zod (400), existencia (404), RBAC misiones:terreno:ejecutar y pertenencia a cuadrilla (403) e invariantes de estado (409)	Todas las 9 peticiones cURL respondieron con los códigos HTTP y mensajes JSON exactos esperados	APROBADO	02/12/2026 19:33	N/A	feat(api): actualizar tipos OpenAPI para aceptacion de mision de cuadrilla (H40)
CP-H40-PWA-11	Protección perimetral en src/proxy.ts redirigiendo rutas protegidas de cuadrilla hacia /terreno/login sin cookie sgrai_auth_token	Seguridad / Perímetro	Sistema / Middleware	Alta	Build productivo compilado (npm run build) y servido vía next start	GET /terreno/login y GET /terreno/cuadrilla/misiones/f4140000-0000-4000-8000-000000000001 sin cookie	/terreno/login responde HTTP 200 OK y la ruta protegida responde HTTP 307 Temporary Redirect con location: /terreno/login?returnUrl=...	Respuestas 200 OK y 307 Temporary Redirect hacia /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Ff4140000-0000-4000-8000-000000000001 verificadas	APROBADO	02/12/2026 19:33	N/A	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-12	Cumplimiento de ergonomía táctil Flat UI (min-height: 56px, border-radius: 0px), uso exclusivo de lucide-react y ausencia total de emojis	Usabilidad / Diseño Terreno	Estática / CSS / UI	Media	Estilos en MisionDetailLayout.module.css, componente CuadrillaMisionDetailPage y árbol src/	Inspección de .actionPrimaryButton, prueba DOM emojiRegex y rg Unicode en src/	Altura mínima >= 48px (56px), esquinas rectas a 0px, cero emojis en src/ y cero advertencias en código de HU-40	.actionPrimaryButton posee min-height: 56px y border-radius: 0px; rg retorna NO_EMOJIS_IN_SRC	APROBADO	02/12/2026 19:33	N/A	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-13	Auto-alojamiento de tipografía Noto Sans (next/font/local), verificación TypeScript (tsc --noEmit), ESLint (npm run lint) y build (npm run build)	Estática / Build	Sistema	Crítica	Rama feature/h40-cuadrilla-aceptar-asignacion actualizada	grep -rn "next/font/google" src, npx tsc --noEmit, npm run lint, npm run build	0 usos de next/font/google, 0 errores TS, 0 errores ESLint y build productivo limpio con salida standalone/webpack	OK: sin Google Fonts, tsc --noEmit exit 0, npm run lint (0 errors, 3 warnings preexistentes en EvaluacionReporteCierreCard.tsx), npm run build exit 0 (8/8 rutas)	APROBADO	02/12/2026 19:33	N/A	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-14	Ejecución completa de la suite Vitest verificando ausencia de regresiones en flujos de Patrulla (H36), Cuadrilla (H41/H68) y conectividad	Regresión / Automatización	Unitaria / Integración	Alta	Suite completa de sgrai-pwa (62 archivos)	npm test y ejecución focalizada de PatrullaDetailPage.test.tsx, CuadrillaDetailPage.test.tsx, misionesService.test.ts, useConnectivity.test.ts	100% de pruebas aprobadas incluyendo toast homologado en PatrullaDetailPage	62/62 archivos y 300/300 pruebas globales aprobadas (10.64s); 5/5 suites focalizadas (51/51 tests) aprobadas	APROBADO	02/12/2026 19:33	N/A	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-15	Revisión de manual de usuario (H40-aceptar-mision-cuadrilla.md) y documentación técnica (contratos-terreno.md, components.md, H40 plan)	Documentación (AGENTS.md §5)	Documentación	Media	Documentación agregada en docs/	Revisión de docs/manuals/H40-aceptar-mision-cuadrilla.md, docs/api/contratos-terreno.md (§2.1.b) y docs/design/components.md (§7)	Inclusión obligatoria de sección Comportamiento sin Conexión, permisos GPS/RBAC (misiones:terreno:ejecutar), contrato HTTP y componentes compartidos	Secciones obligatorias completas y consistentes con textos de interfaz y endpoints	APROBADO	02/12/2026 19:33	N/A	docs(cuadrilla): agregar manual de usuario H40 y actualizar contratos API, componentes y matriz QA
CP-H40-PWA-16	Suscripción de sala cuadrilla:{id} en NotificacionesTerrenoContext (prueba unitaria con mocks) y redirección de "Ver Misión" a /cuadrilla/misiones/{id}	Tiempo Real / Unitaria	Contexto / Componente	Alta	NotificacionesTerrenoProvider con esCuadrilla: true, unidadId: 'cuadrilla-uuid-555' y mocks de socketClient y notificacionesService	Emisión simulada de mision:asignada (ATENCION_CUADRILLA) y clic en btn-ver-mision-banner	Invoca unirseASalaCuadrilla, muestra código MIS-2026-0005 y afectación en banner, navega a /cuadrilla/misiones/{id} y llama salirDeSalaCuadrilla al desmontar	Prueba unitaria mockeada H40: suscribe a sala cuadrilla:{id} aprobada en NotificacionesTerrenoContext.test.tsx (hallazgos reales registrados en BUG-H40-PWA-01 y 02)	APROBADO	02/12/2026 19:33	N/A	feat(realtime): habilitar alertas de mision asignada para cuadrilla en NotificacionesTerrenoProvider (H40)
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola

Todos los comandos fueron ejecutados desde la raíz del repositorio `web-app`.

### 5.1. Ejecución de Pruebas Automatizadas Focalizadas (Vitest `-t`)

```bash
npm test -- -t "Aceptación de Asignación \(H40\)"
```

**Salida Observada:**
```text
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (11 tests | 5 skipped) 1263ms
   ✓ CuadrillaMisionDetailPage — Aceptación de Asignación (H40) > muestra el botón principal "Aceptar Asignación" junto a "Rechazar Misión" cuando está DESPACHADA y tiene permiso misiones:terreno:ejecutar  381ms
   ✓ CuadrillaMisionDetailPage — Aceptación de Asignación (H40) > al presionar "Aceptar Asignación" online transiciona a Faena en Curso, emite toast de éxito y habilita reportes y evidencia  393ms

 Test Files  1 passed | 61 skipped (62)
      Tests  6 passed | 294 skipped (300)
   Duration  8.49s (transform 4.16s, setup 12.07s, collect 20.79s, tests 1.26s, environment 61.99s, prepare 7.27s)
```

```bash
npm test -- -t "aceptarMision — Delegado de Cuadrilla \(H40\)"
```

**Salida Observada:**
```text
 ✓ src/services/__tests__/misionesService.test.ts (21 tests | 17 skipped) 16ms

 Test Files  1 passed | 61 skipped (62)
      Tests  4 passed | 296 skipped (300)
   Duration  8.59s (transform 4.38s, setup 12.76s, collect 19.98s, tests 16ms, environment 62.22s, prepare 7.13s)
```

```bash
npm test -- -t "drena acción ACEPTAR_MISION de cuadrilla"
```

**Salida Observada:**
```text
 ✓ src/hooks/__tests__/useConnectivity.test.ts (6 tests | 5 skipped) 43ms

 Test Files  1 passed | 61 skipped (62)
      Tests  1 passed | 299 skipped (300)
   Duration  8.66s (transform 4.17s, setup 12.31s, collect 20.92s, tests 43ms, environment 62.14s, prepare 7.53s)
```

```bash
npm test -- -t "H40: suscribe a sala cuadrilla"
```

**Salida Observada:**
```text
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (5 tests | 4 skipped) 90ms

 Test Files  1 passed | 61 skipped (62)
      Tests  1 passed | 299 skipped (300)
   Duration  8.56s (transform 3.68s, setup 12.04s, collect 19.71s, tests 90ms, environment 62.95s, prepare 7.20s)
```

### 5.2. Ejecución de Suites Completas Vinculadas a HU-40 y Suite Global

```bash
npx vitest run \
  'src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx' \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/context/__tests__/NotificacionesTerrenoContext.test.tsx \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx'
```

**Salida Observada:**
```text
 ✓ src/services/__tests__/misionesService.test.ts (21 tests) 19ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (6 tests) 87ms
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (5 tests) 76ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (8 tests) 349ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (11 tests) 500ms

 Test Files  5 passed (5)
      Tests  51 passed (51)
   Duration  1.92s (transform 970ms, setup 616ms, collect 2.05s, tests 1.03s, environment 2.30s, prepare 309ms)
```

```bash
npm test
```

**Salida Observada:**
```text
 Test Files  62 passed (62)
      Tests  300 passed (300)
   Duration  10.64s (transform 4.68s, setup 13.09s, collect 24.41s, tests 23.02s, environment 66.62s, prepare 7.60s)
```

### 5.3. Verificación de Calidad Estática, Fuentes Locales, Tipos y Build de Producción

```bash
npx tsc --noEmit
npm run lint
npm run build
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]' src/ || echo "NO_EMOJIS_IN_SRC"
```

**Salidas Observadas:**
```text
npx tsc --noEmit -> exit code 0

npm run lint ->
/home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/components/misiones/EvaluacionReporteCierreCard.tsx
   12:3  warning  'Info' is defined but never used                           @typescript-eslint/no-unused-vars
  237:9  warning  'contadorResumenClase' is assigned a value but never used  @typescript-eslint/no-unused-vars
  244:9  warning  'contadorMotivoClase' is assigned a value but never used   @typescript-eslint/no-unused-vars
✖ 3 problems (0 errors, 3 warnings)

npm run build ->
▲ Next.js 16.3.4 (webpack)
✓ Compiled successfully in 13.4s
✓ Finished TypeScript in 10.0s
✓ Generating static pages using 11 workers (8/8) in 607ms
Route (app): /, /_not-found, /cuadrilla/misiones, /cuadrilla/misiones/[id], /login, /manifest.webmanifest, /patrulla/misiones, /patrulla/misiones/[id], /perfil

OK: sin Google Fonts
NO_EMOJIS_IN_SRC
```

### 5.4. Verificación de Contrato OpenAPI Vivo frente a `src/types/api-generated.d.ts` (`BUG-H40-PWA-04`)

```bash
npx openapi-typescript http://localhost:3001/openapi.json > /tmp/api-generated-live.d.ts && \
diff -u src/types/api-generated.d.ts /tmp/api-generated-live.d.ts | sed -n '200,260p'
```

**Diferencia Observada en `AceptarMisionResponse`:**
```diff
                     /** Format: uuid */
                     patrullaId: string | null;
                     /** Format: uuid */
-                    cuadrillaId: string | null;
+                    cuadrillaId?: string | null;
                     /** @description Timestamp ISO 8601 fijado al momento de aceptar la misión */
                     fechaInicio: string;
                     actualizadoEn: string;
                 };
-                cuadrilla: {
+                cuadrilla?: {
                     /** Format: uuid */
                     id: string;
                     nombre: string;
...
                     estado: string;
-                    /** @enum {string} */
-                    prioridad?: "BAJA" | "MEDIA" | "ALTA" | "CRITICA";
+                    prioridad?: string;
                 } | null;
```

### 5.5. Pruebas de Integración con cURL sobre `sgrai-api` (`:3001`) y PWA (`next start`)

#### Autenticación de `DELEGADO_CUADRILLA` (`andres.morales@valdivia.cl`) y Verificación de Permisos
```bash
curl -s -X POST http://localhost:3001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"andres.morales@valdivia.cl","password":"Valdivia2026!"}'
```
**Respuesta Obtenida (`200 OK`, extracto de `usuario`):**
```json
{
  "id": "00000000-0000-4000-8000-000000000006",
  "rut": "16.789.012-3",
  "nombre": "Andrés Morales Ríos",
  "email": "andres.morales@valdivia.cl",
  "rolCodigo": "DELEGADO_CUADRILLA",
  "permisos": [
    "recursos:leer",
    "misiones:leer",
    "reportes:crear",
    "misiones:terreno:ejecutar"
  ],
  "unidadId": "c1e10000-0000-4000-8000-000000000005",
  "unidadNombre": "Cuadrilla EST Mitigación Costera Niebla",
  "unidadActiva": true
}
```

#### Evidencia de Reproducción `BUG-H40-PWA-02` (ACK Sintético desde `DELEGADO_CUADRILLA`)
```bash
curl -s -i -X PATCH "http://localhost:3001/api/terreno/notificaciones/notif-f4140000-0000-4000-8000-000000000001-1700000000000/estado" \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"estado":"RECIBIDA"}'
```
**Respuesta Obtenida (`403 Forbidden`):**
```http
HTTP/1.1 403 Forbidden
content-type: application/json

{"message":"Acceso denegado. Se requiere el permiso 'misiones:terreno:verificar' para gestionar notificaciones de terreno."}
```

#### Evidencia de Validación, RBAC y Conflictos en `POST /api/misiones/{id}/aceptar`
```bash
# 1. Sin cabecera Bearer (401)
curl -s -i -X POST http://localhost:3001/api/misiones/70000000-0000-4000-8000-000000000001/aceptar \
  -H "Content-Type: application/json" -d '{}'

# 2. UUID inválido (400)
curl -s -i -X POST http://localhost:3001/api/misiones/uuid-invalido/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 3. Latitud WGS84 fuera de rango (400)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{"latitud":999,"longitud":-73.245209}'

# 4. Misión inexistente (404)
curl -s -i -X POST http://localhost:3001/api/misiones/99999999-9999-4999-8999-999999999999/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 5. Delegado intentando aceptar misión de otra cuadrilla (403)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 6. Patrulla verificadora intentando aceptar misión de cuadrilla (403)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $PATRULLA_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 7. Rol Call Center sin permiso de terreno (403)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $CALL_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 8. Conflicto idempotente sobre misión ya EN_CURSO (409)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"latitud":-39.819588,"longitud":-73.245209}'

# 9. Conflicto terminal sobre incidente ya RESUELTO (409)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000004/aceptar \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{}'
```

**Respuestas Obtenidas:**
```text
1. HTTP/1.1 401 Unauthorized -> {"message":"Se requiere cabecera de autenticación Authorization: Bearer <token>."}
2. HTTP/1.1 400 Bad Request -> {"message":"El identificador de la misión proporcionado no es un UUID válido.","errors":[{"campo":"id","mensaje":"El identificador de la misión debe ser un UUID válido."}]}
3. HTTP/1.1 400 Bad Request -> {"message":"Datos de entrada inválidos.","errors":[{"campo":"latitud","mensaje":"La latitud no puede ser mayor a 90."}]}
4. HTTP/1.1 404 Not Found -> {"message":"No se encontró ninguna misión con el identificador proporcionado."}
5. HTTP/1.1 403 Forbidden -> {"message":"No está autorizado para aceptar una misión asignada a otra cuadrilla operativa."}
6. HTTP/1.1 403 Forbidden -> {"message":"No cuenta con el permiso requerido: misiones:terreno:ejecutar"}
7. HTTP/1.1 403 Forbidden -> {"message":"No cuenta con el permiso requerido: misiones:terreno:verificar"}
8. HTTP/1.1 409 Conflict -> {"message":"La misión no puede ser aceptada porque su estado actual es 'EN_CURSO'. Solo se pueden aceptar misiones en estado 'DESPACHADA'."}
9. HTTP/1.1 409 Conflict -> {"message":"El incidente asociado no se encuentra en un estado válido para atención (estado actual: 'RESUELTO')."}
```

#### Protección Perimetral PWA (`next start`)
```bash
curl -s -i http://localhost:3099/terreno/login | head -n 15
curl -s -i http://localhost:3099/terreno/cuadrilla/misiones/f4140000-0000-4000-8000-000000000001 | head -n 15
```

**Respuestas Obtenidas:**
```http
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Ff4140000-0000-4000-8000-000000000001
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (CA) — HU-40 | Responsabilidad Arquitectónica | Casos Asociados | Dictamen de Auditoría |
|---|---|---|---|
| **CA-1:** La aplicación móvil de cuadrilla (`sgrai-pwa`) debe mostrar la pantalla de solicitud de misión con el detalle del incidente a atender. | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `MisionDetalleHeaderCard`) | `CP-H40-PWA-01`, `CP-H40-PWA-11`, `CP-H40-PWA-16` | **Cumplido** |
| **CA-2:** Debe proveer un botón principal y accesible `'Aceptar Asignación'`. | `sgrai-pwa` (`MisionDespachoActionsCard`, `.actionPrimaryButton`) | `CP-H40-PWA-01`, `CP-H40-PWA-02`, `CP-H40-PWA-12` | **Cumplido** (`56px`, `border-radius: 0px`) |
| **CA-3:** Al presionar `'Aceptar Asignación'`, la PWA debe llamar al endpoint `POST /api/misiones/{id}/aceptar`. | `sgrai-pwa` (`misionesService.aceptarMision`, `useConnectivity`) | `CP-H40-PWA-03`, `CP-H40-PWA-05`, `CP-H40-PWA-06`, `CP-H40-PWA-07`, `BUG-H40-PWA-04` | **Con Observaciones** (edición manual OpenAPI `BUG-H40-PWA-04`) |
| **CA-4:** La API debe ejecutar transacción atómica (`DESPACHADA` a `EN_CURSO`, `fecha_inicio`, `cuadrilla = EN_MISION`, `incidente = EN_ATENCION`, hito `'Asignación Aceptada por Cuadrilla'`). | `sgrai-api` (transacción) y `sgrai-pwa` (persistencia y mapeo) | `CP-H40-PWA-03`, `CP-H40-PWA-04`, `CP-H40-PWA-08`, `BUG-H40-PWA-03` | **Con Observaciones** (`BUG-H40-PWA-03` en sincronización `409`) |
| **CA-5:** El sistema debe emitir notificación WebSocket `incidente:actualizado` y `mision:actualizada` al Centro de Mando. | `sgrai-api` (emisión) / `sgrai-web` (Kanban) / `sgrai-pwa` (`NotificacionesTerrenoContext`, `useTerrenoSocket`) | `CP-H40-PWA-16`, `BUG-H40-PWA-01`, `BUG-H40-PWA-02` | **Observado en Cliente PWA** (`BUG-H40-PWA-01` y `BUG-H40-PWA-02` en notificaciones de cuadrilla) |
| **CA-6:** La PWA debe cambiar a la pantalla de misión activa en terreno habilitando el registro de llegada y reportes. | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `MisionEstadoActivoCard`, `CierreMisionCuadrillaCard`, `CargaEvidenciaCard`) | `CP-H40-PWA-04`, `CP-H40-PWA-06`, `CP-H40-PWA-08`, `BUG-H40-PWA-03` | **Parcial / Dependiente de H42** (transiciona a `Faena en Curso` habilitando evidencia H43 e informe de cierre H68; registro de llegada pertenece a rama independiente HU-42) |
| **CA-7:** El endpoint debe requerir el permiso RBAC `misiones:terreno:ejecutar`. | `sgrai-api` (guard RBAC) y `sgrai-pwa` (`tienePermiso('misiones:terreno:ejecutar')`) | `CP-H40-PWA-02`, `CP-H40-PWA-09`, `CP-H40-PWA-10` | **Cumplido** |

---

## 7. Dictamen de Auditoría

De acuerdo con la evidencia técnica recopilada en la inspección de código fuente, pruebas automatizadas, verificación de contrato OpenAPI y pruebas en vivo contra `sgrai-api`, la rama `feature/h40-cuadrilla-aceptar-asignacion` presenta una base funcional sólida en el componente de detalle y en `misionesService.aceptarMision`, pero **NO se autoriza su integración hacia `develop`** mientras permanezcan abiertos los defectos `BUG-H40-PWA-01`, `BUG-H40-PWA-02`, `BUG-H40-PWA-03` y `BUG-H40-PWA-04`.

**Dictamen:** **NO APROBADO PARA MERGE — Pendiente de Subsanación de 4 Defectos y Ciclo de Re-Test.**
