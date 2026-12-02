# Auditoría Técnica y Matriz de Casos de Prueba — HU-[75]: Cerrar Operativo de Recuperación (Cliente Terreno `sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H75-cerrar-operativo-recuperacion`  
**Historia de Usuario:** HU-[75] — *"Como Encargado Quiero decretar la conclusión formal de un operativo de recuperación una vez entregadas las ayudas o rehabilitado el sector. Para cerrar el evento en el sistema, liberar los recursos y devolver al inventario los insumos remanentes no consumidos."*  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** Liderazgo de Aseguramiento de Calidad (QA Lead)  
**Fecha y Hora de Auditoría Inicial:** `30/11/2026 13:15 -03:00`  
**Fecha y Hora de Ciclo Re-Test:** `02/12/2026 18:10 -03:00`  
**Commit Evaluado en Re-Test:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` (tras integración `Merge branch 'develop' into feature/H75-cerrar-operativo-recuperacion`)  
**Entorno de Ejecución Re-Test:** Linux, Node.js, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, Vitest v3.2.7, React Testing Library, ESLint 9  
**Dictamen de Re-Test:** **RECHAZADO — CAMBIOS SOLICITADOS (`6` de `6` defectos previos corregidos; `3` nuevos defectos detectados en la iteración de fix: `1` Alto, `2` Medios; `23` de `26` casos aprobados — `88.5%` Pass)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades de SGRAI, la acción **'Declarar Concluido'** del rol `ENCARGADO`, el modal de cierre formal en Centro de Mando, la transacción atómica `POST /api/eventos-atp/recuperacion/[id]/cerrar` (actualización de `recuperacion.estado = 'COMPLETADA'`, reintegro atómico de `recurso.cantidad_en_uso` y transición de patrullas a `DISPONIBLE`) y la emisión WebSocket hacia las salas `encargado` y `mapa` residen en `sgrai-web` y `sgrai-api`.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), la rama `feature/H75-cerrar-operativo-recuperacion` implementa la contraparte operativa de campo para misiones de tipo `RECUPERACION`:

- Preservación de `tipoMision` y `fechaCierre` en `MisionLocal`, `sincronizarMisiones` y `obtenerDetalleMision`.
- Identificación visual con el chip `Recuperación operativa` en `MisionCard` y exclusión de formularios de triage de incidentes (`tipología`, `prioridad` y `reporte de verificación`) en `PatrullaMisionDetailPage`.
- Aceptación de misiones `RECUPERACION` (`POST /api/misiones/{id}/aceptar`) manteniendo estado de patrulla `EN_RECUPERACION` tanto online como offline y textos específicos de recuperación.
- Formulario de cierre en terreno (`RecuperacionReporteCierreCard` + `ModalConfirmacionCierreRecuperacion` + `reporteRecuperacionService.ts` + `src/lib/validations/reporteRecuperacion.ts`) sujeto al permiso `reportes:crear`, con bloqueo para activos individuales (`esIndividual: true`), validación Zod previa y respaldo Offline-First (`REPORTAR_CIERRE_RECUPERACION`).
- Escucha de eventos en tiempo real (`recuperacion:actualizada`, `mision:actualizada`, `patrulla:actualizada`) en `useTerrenoSocket`, actualizando reactivamente `PatrullaMisionesPage`, `PatrullaMisionDetailPage`, `TerrenoResumenOperativo` y `TerrenoSiguienteMision`.

---

## 1. Resumen Ejecutivo

Tras ejecutar el ciclo formal de **Re-Test** (`02/12/2026 18:10`) sobre el commit `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación` e integración con `develop`, se verificó la subsanación íntegra de los **6 defectos reportados en la auditoría inicial** (`BUG-H75-PWA-01` a `BUG-H75-PWA-06`):

- La suite completa `npm test` recuperó el estado verde (`74/74` archivos y `421/421` pruebas en `16.00s`), incorporando `reporteRecuperacionService.test.ts`, casos en `useConnectivity.test.ts`, `useTerrenoSocket.test.ts` y validación RBAC en `PatrullaRecuperacion.test.tsx`.
- Se implementó el control RBAC `reportes:crear` en `PatrullaMisionDetailPage`, el esquema Zod `reportarCierreRecuperacionSchema` + `validarReporteCierreRecuperacion` en `src/lib/validations/reporteRecuperacion.ts`, soporte para activos individuales (`esIndividual: true`) y sincronización reactiva de inputs en `RecuperacionReporteCierreCard.tsx`.
- Se corrigió la preservación del reporte optimista en `obtenerDetalleMision`, el estado `EN_RECUPERACION` en la aceptación offline, la reversión `revertirReporteRecuperacionOptimista` en `offlineQueue.ts` y la actualización inmediata de `ConnectionStatusBadge`.
- Se incorporó `recuperacion:actualizada` en `useTerrenoSocket.ts` junto con el control de concurrencia por `useRef` en `PatrullaMisionDetailPage`, la regeneración de `src/types/api-generated.d.ts` desde OpenAPI, la derivación de tipos en `src/types/offline.ts` y la limpieza de tokens CSS en `RecuperacionReporteCierreCard.module.css` y `RecuperacionMisionEstadoCard.module.css`.

No obstante, la inspección detallada de los cambios del commit de corrección reveló **3 nuevos defectos** (`1` Alto y `2` Medios: `BUG-H75-PWA-07`, `BUG-H75-PWA-08` y `BUG-H75-PWA-09`) que impiden aprobar el cierre de la rama hacia `develop`:

1. **`BUG-H75-PWA-07` (Media):** En `useConnectivity.test.ts:1233`, la nueva prueba de rechazo `409` sobre `REPORTAR_CIERRE_RECUPERACION` falla internamente (`AssertionError: expected true to be false` emitido en `stderr`) al quedar capturada la excepción en el bloque `try/catch` de `useConnectivity.ts:936` y abortar `sgrai:outbox-synced`; adicionalmente, `reporteRecuperacionService.test.ts:74-99` usa `{ exito: true, mensaje: ... } as unknown as never` en lugar del esquema real OpenAPI `ReportarCierreRecuperacionResponse` (`{ message, data: { ..., hito } }`).
2. **`BUG-H75-PWA-08` (Alta):** `useConnectivity.ts:858-869` emite `sgrai:sync-error` al revertir un reporte offline rechazado, pero ningún componente del flujo `RECUPERACION` (`RecuperacionReporteCierreCard.tsx` ni `PatrullaMisionDetailPage`) se suscribe a dicho evento, dejando al operador sin aviso visual; además, `misionesService.ts:726` sobrescribe `datosBaseMision.recuperacion` con `previa.datosAdicionales` cuando `mantenerOptimista` está activo y `RecuperacionReporteCierreCard.tsx:103-122,153` contabiliza activos individuales (`esIndividual: true`) dentro de los totales consumibles del modal y de la vista resumen cuando no vienen explícitos en `consumos`.
3. **`BUG-H75-PWA-09` (Media):** `docs/api/contratos-terreno.md:487-510` documenta la respuesta `200 OK` de `POST /api/misiones/{id}/reportar-cierre-recuperacion` con `"exito": true`, `"mensaje"` y sin `"hito"`, en discordancia con `src/types/api-generated.d.ts:17450-17473` (`message` y `data.hito`), y `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md:44-49` omite la captura GPS en el envío de cierre y mantiene la referencia a *"seguimiento pasivo"*.

| Indicador / Verificación | Auditoría Inicial (`30/11/2026`) | Ciclo Re-Test (`02/12/2026`) | Observación Técnica |
|---|---|---|---|
| Total de casos en matriz (HU-75 PWA) | `20` casos | `26` casos | `6` defectos previos `APROBADO` + `3` defectos nuevos `ABIERTO` + `17` casos base/regresión `APROBADO` |
| Tasa de aprobación (% Pass) | `70.0%` (`14 / 20`) | `88.5%` (`23 / 26`) | Pendiente de resolución de `BUG-H75-PWA-07`, `08` y `09` |
| Defectos abiertos por severidad | `1` Crítica, `3` Alta, `2` Media | `0` Crítica, `1` Alta, `2` Media | Subsanados los `6` defectos iniciales; `3` defectos detectados en la iteración de Re-Test |
| Suite automatizada completa (`npm test`) | **FALLIDO** (`52/53` archivos; `240/241` tests) | **APROBADO (con `stderr` en `useConnectivity.test.ts:1233`)** (`74/74` archivos; `421/421` tests en `16.00s`) | `PatrullaRecuperacion.test.tsx` corregido; `useConnectivity.test.ts:1233` lanza `AssertionError` capturado por `useConnectivity.ts` |
| Subconjunto H75 y sync (`9` archivos de prueba) | **FALLIDO** (`5/6` archivos; `30/31` tests) | **APROBADO (con `stderr`)** (`9/9` archivos; `89/89` tests en `2.63s`) | `5` suites exclusivas H75 aprueban `18/18` tests en `2.29s` |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | **APROBADO** (`0` errores, `0` advertencias, exit `0`) | Cumplimiento limpio |
| Comprobación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores) | **APROBADO** (`0` errores, exit `0`) | Contratos de `RECUPERACION` derivados de `api-generated.d.ts` |
| Build de producción (`npm run build`) | **APROBADO** (exit `0`, `4.8s`) | **APROBADO** (exit `0`, compilación `4.9s`, TS `5.7s`, `8/8` páginas) | Empaquetado Webpack Next.js 16.3.4 sin errores |
| Prohibición de emojis / Tokens CSS H75 | `0` emojis / `--color-border` en CSS | **APROBADO** (`0` emojis / `0` usos de `--color-border`) | `border-radius: var(--radius-none, 0px)` verificado |

---

## 2. Registro Técnico de Defectos (Verificación de Subsanación y Nuevos Hallazgos)

### A. Defectos Detectados en Re-Test (Abiertos)

#### `BUG-H75-PWA-07` — Aserción fallida silenciada en `useConnectivity.test.ts:1233` (`AssertionError` en `stderr`) y respuesta mock no contractual en `reporteRecuperacionService.test.ts`

- **Severidad:** Media (Calidad y Fiabilidad de Pruebas Automatizadas / Contrato OpenAPI)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/hooks/__tests__/useConnectivity.test.ts` (líneas 1170–1174 y 1211–1253, específicamente línea 1233)
  - `src/services/__tests__/reporteRecuperacionService.test.ts` (líneas 73–99 y 182)
- **Descripción Técnica:**
  1. En `useConnectivity.test.ts:1223-1235`, el caso *"revierte reporte optimista y emite sgrai:sync-error cuando REPORTAR_CIERRE_RECUPERACION recibe 409"* ejecuta `expect(ok).toBe(false)` dentro del callback de `sincronizarColaOutbox`. Dado que `useConnectivity.ts` clasifica `409 Conflict` para `REPORTAR_CIERRE_RECUPERACION` como `esConflictoTerminal = true` y retorna `procesada = true` (líneas 297, 310 y 929) para retirar la acción de la cola, `expect(ok).toBe(false)` lanza `AssertionError: expected true to be false` durante el test. El bloque `try/catch` de `useConnectivity.ts:936` captura dicha excepción imprimiendo únicamente un `console.warn` en `stderr`, omitiendo el despacho de `sgrai:outbox-synced` y permitiendo que Vitest reporte el test como aprobado.
  2. En `reporteRecuperacionService.test.ts:74-99`, el mock de `apiClient.POST` utiliza `{ exito: true, mensaje: 'Reporte enviado.', data: ... } as unknown as never`. Conforme a `ReportarCierreRecuperacionResponse` en `src/types/api-generated.d.ts:17450-17473`, el servidor retorna `{ message, data: { misionId, recuperacionId, reportePatrulla, hito } }` (sin propiedades `exito` ni `mensaje`), provocando que `data.message` en `reporteRecuperacionService.ts:148` resulte `undefined` durante la prueba.
- **Comportamiento Esperado:** Corregir la aserción en `useConnectivity.test.ts:1233` a `expect(ok).toBe(true)` (con `{ total: 1, exitosas: 1, fallidas: 0 }`) eliminando el `AssertionError` de `stderr` y verificando el despacho de `sgrai:outbox-synced`, y alinear el mock de `reporteRecuperacionService.test.ts` (y `useConnectivity.test.ts:1171`) con el esquema exacto `ReportarCierreRecuperacionResponse` sin doble cast `as unknown as never`.

---

#### `BUG-H75-PWA-08` — Ausencia de consumidor visual para `sgrai:sync-error` en recuperación, sobrescritura de `recuperacion` en `obtenerDetalleMision` bajo `mantenerOptimista` y cómputo erróneo de activos individuales en modal/resumen

- **Severidad:** Alta (Consistencia Offline-First, Reconciliación Visual e Integridad de Stock Reportado)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/components/misiones/RecuperacionReporteCierreCard.tsx` (líneas 103–122 y 148–162)
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 481–485 y ausencia de listener `sgrai:sync-error`)
  - `src/services/misionesService.ts` (líneas 724–727)
- **Descripción Técnica:**
  1. **Sin retroalimentación al rechazar cierre offline (`sgrai:sync-error`):** `useConnectivity.ts:858-869` emite `sgrai:sync-error` cuando el servidor rechaza `REPORTAR_CIERRE_RECUPERACION` (`409`/`4xx`), comportamiento prometido en `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md:38`. Sin embargo, ningún componente del módulo de recuperación (`RecuperacionReporteCierreCard.tsx` ni `PatrullaMisionDetailPage`) se suscribe a `sgrai:sync-error` (a diferencia de `CierreMisionCuadrillaCard.tsx:162-183`), por lo que la tarjeta `"Pendiente de confirmación"` desaparece silenciosamente sin informar al usuario el motivo del rechazo.
  2. **Sobrescritura de `datosBaseMision.recuperacion` en `misionesService.ts:724-727`:** Cuando `mantenerOptimista` es `true`, `obtenerDetalleMision` combina `{ ...datosBaseMision, ...previa.datosAdicionales }`. Debido a que `previa.datosAdicionales` prevalece completo sobre `datosBaseMision`, reemplaza la propiedad `datosBaseMision.recuperacion` (que en líneas 635–654 ya había fusionado los recursos oficiales del servidor `d.recuperacion` con `recPrevia.reportePatrulla`). Si `previa` fue persistida desde un fallback sin `recuperacion` completa (por ejemplo `reporteRecuperacionService.ts:94` con `{ id: '', recursos: [] }`), se pierden los recursos reales hasta que finalice la sincronización.
  3. **Cómputo de `esIndividual` en modal y resumen:** En `RecuperacionReporteCierreCard.tsx:103-122`, `totales.asignado` suma `rec.cantidadAsignada` incluso para activos con `esIndividual: true` mientras fija `consumido = 0`, por lo que `ModalConfirmacionCierreRecuperacion` incluye vehículos/maquinaria dentro de *"Insumos consumidos"* y *"Remanente a devolver"*. Adicionalmente, en la vista de reporte ya enviado (línea 153), `consumoReportado?.cantidadConsumida ?? rec.cantidadAsignada` asigna `cantidadAsignada` como consumida si un activo `esIndividual` no figura en `reporteExistente.consumos`, debiendo ser `0`.
  4. *(Observación menor asociada en `page.tsx:481-485`):* Cuando la misión `RECUPERACION` tiene `sincronizacionPendiente: true` únicamente por haberse aceptado offline (`ACEPTAR_MISION` sin `reportePatrulla` aún), el banner `mensajeOffline` indica erróneamente que el pendiente corresponde al reporte de cierre.
- **Comportamiento Esperado:** Suscribir `RecuperacionReporteCierreCard.tsx` (o `PatrullaMisionDetailPage`) a `sgrai:sync-error` filtrando por `tipo === 'REPORTAR_CIERRE_RECUPERACION'` y `misionId` para mostrar alerta/toast de rechazo; preservar `datosBaseMision.recuperacion` (fusionado en líneas 637–653) en `misionesService.ts:726`; excluir recursos `esIndividual` de los totales consumibles del modal y usar `0` como respaldo para `esIndividual` en línea 153.

---

#### `BUG-H75-PWA-09` — Discrepancia en el formato de respuesta documentado en `docs/api/contratos-terreno.md` y omisión de captura GPS de cierre en manual H75

- **Severidad:** Media (Documentación Técnica de Contratos y Manual de Usuario)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `docs/api/contratos-terreno.md` (líneas 487–511)
  - `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md` (líneas 44–49)
- **Descripción Técnica:**
  1. `docs/api/contratos-terreno.md:487-511` documenta el cuerpo exitoso (`200 OK`) de `POST /api/misiones/{id}/reportar-cierre-recuperacion` con los campos `"exito": true`, `"mensaje": "..."` y omite `"hito"`, contradiciendo el esquema oficial `ReportarCierreRecuperacionResponse` generado en `src/types/api-generated.d.ts:17450-17473` (`"message"`, `"data.misionId"`, `"data.recuperacionId"`, `"data.reportePatrulla"`, `"data.hito"`).
  2. `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md:44-49` indica únicamente captura GPS al aceptar la misión y en telemetría, omitiendo que `reportarCierreRecuperacionTerreno` también adjunta coordenadas GPS opcionales al enviar el reporte de cierre, y mantiene en línea 49 la redacción obsoleta *"seguimiento pasivo de misiones de recuperación"*.
- **Comportamiento Esperado:** Homologar el JSON de respuesta en `docs/api/contratos-terreno.md:487-511` con `ReportarCierreRecuperacionResponse` (`message` y `data.hito`) y actualizar la sección 4 del manual H75 para documentar el uso opcional de GPS durante el envío del reporte de cierre y retirar la referencia a seguimiento pasivo.

---

### B. Defectos de Auditoría Inicial Verificados y Subsanados en Re-Test

#### `BUG-H75-PWA-01` — Fallo de suite `PatrullaRecuperacion.test.tsx` y ausencia de pruebas unitarias para `reporteRecuperacionService.ts` y `useConnectivity.ts`
- **Severidad:** Crítica
- **Estado:** **CORREGIDO / APROBADO (Verificado en Re-Test — `02/12/2026 18:10`)**
- **Commit de Solución:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación`
- **Verificación en Re-Test:**
  - `PatrullaRecuperacion.test.tsx:125-127` actualizó la aserción a `recuperacion-reporte-cierre-card` e incorporó prueba RBAC (`2/2` tests aprobados en `224ms`).
  - Se creó `src/services/__tests__/reporteRecuperacionService.test.ts` (`4/4` tests aprobados en `12ms`) y se agregaron pruebas de `REPORTAR_CIERRE_RECUPERACION` en `src/hooks/__tests__/useConnectivity.test.ts` (la anomalía detectada en la aserción de línea 1233 queda registrada independientemente en `BUG-H75-PWA-07`).
  - `npm test` completa con `exit code 0` (`74/74` archivos, `421/421` pruebas en `16.00s`).

---

#### `BUG-H75-PWA-02` — Ausencia de control RBAC (`reportes:crear`), omisión de validación Zod previa a IndexedDB y desfase en inputs de consumo
- **Severidad:** Alta
- **Estado:** **CORREGIDO / APROBADO (Verificado en Re-Test — `02/12/2026 18:10`)**
- **Commit de Solución:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación`
- **Verificación en Re-Test:**
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx:513-529` restringe la visibilidad a `((unidadActiva && esEnCurso) || (tieneUnidadAsignada && esFinalizada))` y pasa `deshabilitado={esSoloLectura || !tienePermisoCrearReporte}`.
  - `src/lib/validations/reporteRecuperacion.ts` implementa `reportarCierreRecuperacionSchema` y `validarReporteCierreRecuperacion` (longitud `10..2000`, UUIDs únicos, pares GPS, tope `cantidadAsignada` y rechazo de consumo `> 0` en `esIndividual: true`), ejecutados en `reporteRecuperacionService.ts:71-83` antes de invocar la API o encolar en `outbox`.
  - `RecuperacionReporteCierreCard.tsx` sincroniza `consumosPorRecurso` mediante `useEffect` ante cambios de `misionActual.id` y `firmaRecursos`, y permite vaciar temporalmente inputs numéricos manejando valores `string`.

---

#### `BUG-H75-PWA-03` — Sobrescritura del reporte offline en `obtenerDetalleMision`, estado ICS erróneo al aceptar `RECUPERACION` offline y actualización de `ConnectionStatusBadge`
- **Severidad:** Alta
- **Estado:** **CORREGIDO / APROBADO (Verificado en Re-Test — `02/12/2026 18:10`)**
- **Commit de Solución:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación`
- **Verificación en Re-Test:**
  - `misionesService.ts:224,420-433,635-657` incorpora `'REPORTAR_CIERRE_RECUPERACION'` en `obtenerReferenciasOutboxPendientes` y preserva `recPrevia.reportePatrulla` mientras `mantenerOptimista` es verdadero.
  - `misionesService.ts:753-757,925-926` unifica `resolverEstadoPatrullaPorTipo` asignando `'EN_RECUPERACION'` y omitiendo `estadoIncidente` cuando no existe `incidenteId` en la rama offline.
  - `offlineQueue.ts:754-785` y `useConnectivity.ts:783-876` actualizan `reportePatrulla` en `200 OK` y ejecutan reversión + limpieza de outbox + `obtenerDetalleMision` en `409`/`4xx`. `page.tsx:525` llama `void actualizarPendientes()` en `onReporteEnviado`. *(Las brechas detectadas en el nuevo flujo `sgrai:sync-error`, orden de fusión en línea 726 y totales `esIndividual` se registran en `BUG-H75-PWA-08`.)*

---

#### `BUG-H75-PWA-04` — Suscripción a `recuperacion:actualizada` en `useTerrenoSocket.ts` y control de concurrencia / falsos positivos de toast
- **Severidad:** Alta
- **Estado:** **CORREGIDO / APROBADO (Verificado en Re-Test — `02/12/2026 18:10`)**
- **Commit de Solución:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación`
- **Verificación en Re-Test:**
  - `useTerrenoSocket.ts:100,116` suscribe y limpia `recuperacion:actualizada`; `useTerrenoSocket.test.ts:318-339` valida el despacho de `sgrai:mision-sincronizada` y su limpieza en `unmount` (`6/6` tests aprobados en `38ms`).
  - `page.tsx:84-91,155-189` utiliza `estadoPrevioRef`, `tipoMisionRef` y `sincronizandoDetalleRef`, filtra por `detail?.misionId` y exige `estadoAnterior !== ''` antes de mostrar el toast de cierre.

---

#### `BUG-H75-PWA-05` — Sincronización de `api-generated.d.ts` con OpenAPI y derivación de tipos en `offline.ts`
- **Severidad:** Media
- **Estado:** **CORREGIDO / APROBADO (Verificado en Re-Test — `02/12/2026 18:10`)**
- **Commit de Solución:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación`
- **Verificación en Re-Test:**
  - `src/types/api-generated.d.ts` fue regenerado con el esquema completo (`GET /api/misiones/{id}` incluye `recuperacion` y `esIndividual`, líneas 4041–4068; `ReportarCierreRecuperacionInput` y `ReportarCierreRecuperacionResponse`, líneas 17438–17473; `GET /api/misiones` incluye `fechaCierre`, línea 3508).
  - `src/types/offline.ts:20-39` deriva todos los tipos de recuperación desde `paths[...]` y `components['schemas']`, eliminando los casts manuales sobre `d.recuperacion` en `misionesService.ts`.

---

#### `BUG-H75-PWA-06` — Actualización del manual H75 / `contratos-terreno.md` y corrección de tokens CSS
- **Severidad:** Media
- **Estado:** **CORREGIDO / APROBADO (Verificado en Re-Test — `02/12/2026 18:10`)**
- **Commit de Solución:** `fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación`
- **Verificación en Re-Test:**
  - `RecuperacionReporteCierreCard.module.css` migró `--color-border` a `var(--border-color-neutral, #dfe3e8)` y declaró `border-radius: var(--radius-none, 0px)` (`0` coincidencias de `color-border` en módulos CSS H75). `RecuperacionMisionEstadoCard.module.css` eliminó las clases huérfanas `.infoBox` e `.infoIcon`.
  - `docs/api/contratos-terreno.md:5` corrigió la ruta local absoluta a `../../src/types/api-generated.d.ts` y añadió la sección 5 (`/api/misiones/{id}/reportar-cierre-recuperacion`); `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md` actualizó las secciones 2 y 3 con el formulario interactivo, `esIndividual` y cola offline. *(La discordancia de contrato `exito`/`mensaje` y sección 4 del manual detectadas sobre el texto actualizado se documentan en `BUG-H75-PWA-09`.)*

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H75-PWA-07 | Integridad de aserción en `useConnectivity.test.ts:1233` ante `409` en `REPORTAR_CIERRE_RECUPERACION` y fidelidad OpenAPI en mocks de `reporteRecuperacionService.test.ts` | Unitaria / Contrato | Unitaria | Media | Suite `useConnectivity.test.ts` y `reporteRecuperacionService.test.ts` sobre commit de fix H75 | `npx vitest run src/hooks/__tests__/useConnectivity.test.ts -t REPORTAR_CIERRE_RECUPERACION` y revisión de `reporteRecuperacionService.test.ts:74-99` | Cero `AssertionError` en `stderr`, despacho completo de `sgrai:outbox-synced` y mocks alineados a `ReportarCierreRecuperacionResponse` (`{ message, data: { ..., hito } }`) sin `as unknown as never` | `useConnectivity.test.ts:1233` emite `AssertionError: expected true to be false` en `stderr` (capturado por `useConnectivity.ts:936`); `reporteRecuperacionService.test.ts:75` mockea `{ exito, mensaje } as unknown as never` | ABIERTO | 02/12/2026 18:10 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-08 | Consumidor visual de `sgrai:sync-error` en cierre de recuperación, preservación de `d.recuperacion` bajo `mantenerOptimista` y exclusión de `esIndividual` en totales/respaldo | Offline-First / UI / Integridad | Integración | Alta | Rechazo `409`/`4xx` en sincronización offline de `REPORTAR_CIERRE_RECUPERACION` o misión con activos `esIndividual: true` | Búsqueda de `sgrai:sync-error` en `src/`, inspección de `misionesService.ts:724-727` y `RecuperacionReporteCierreCard.tsx:103-122,153` | Alerta/toast visible al recibir `sgrai:sync-error`; `obtenerDetalleMision` preserva recursos del servidor junto al reporte offline; `esIndividual` excluido de totales consumibles del modal y con respaldo `0` | Ningún componente H75 escucha `sgrai:sync-error`; `misionesService.ts:726` sobrescribe `datosBaseMision.recuperacion` con `previa.datosAdicionales`; modal y línea 153 mezclan/asumen consumo en `esIndividual` | ABIERTO | 02/12/2026 18:10 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-09 | Homologación de respuesta `200 OK` (`message` y `data.hito`) en `docs/api/contratos-terreno.md` y actualización de uso GPS en `H75-cierre-operativo-recuperacion-patrulla.md` | Documentación / Contrato | Documentación | Media | Archivos `docs/api/contratos-terreno.md` y `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md` frente a `api-generated.d.ts` | Comparación de `contratos-terreno.md:487-511` vs `ReportarCierreRecuperacionResponse` y `H75-cierre-operativo-recuperacion-patrulla.md:44-49` vs `reporteRecuperacionService.ts:59` | Contrato `200 OK` documenta `message` y `data.hito` conforme a `api-generated.d.ts`; manual H75 documenta GPS opcional en el envío de cierre y elimina referencia a seguimiento pasivo | `contratos-terreno.md:490-491` documenta `"exito"`/`"mensaje"` sin `"hito"`; manual sección 4 omite GPS en reporte de cierre y mantiene *"seguimiento pasivo"* en línea 49 | ABIERTO | 02/12/2026 18:10 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-01 | Ejecución de suite `PatrullaRecuperacion.test.tsx` y cobertura unitaria de `reporteRecuperacionService.ts` / `useConnectivity.ts` | Funcional / Unitaria / Regresión | Integración / Unitaria | Crítica | Rama `feature/H75-cerrar-operativo-recuperacion` con `RecuperacionMisionEstadoCard` refactorizado | Comandos `npm test` y ejecución de las 9 suites H75/sync en Vitest | 100% de pruebas en verde (`exit code 0`) y pruebas unitarias dedicadas para `reporteRecuperacionService.ts` y `REPORTAR_CIERRE_RECUPERACION` en `useConnectivity` | `npm test` aprueba `74/74` archivos (`421/421` tests en `16.00s`); `reporteRecuperacionService.test.ts` (`4/4`), `PatrullaRecuperacion.test.tsx` (`2/2`) y casos `useConnectivity.test.ts` creados y en verde | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-02 | Validación RBAC (`reportes:crear`) en detalle de recuperación, esquema Zod previo a IndexedDB y sincronización reactiva de consumos | Seguridad / RBAC / Validación | Integración / Unitaria | Alta | Operador patrulla autenticado sin permiso `reportes:crear` o envío con consumos inválidos / activos `esIndividual` | Inspección y pruebas de `page.tsx:513-529`, `reporteRecuperacion.ts`, `reporteRecuperacionService.ts:71-83` y `RecuperacionReporteCierreCard.tsx` | Formulario bloqueado sin `reportes:crear`; payload validado con Zod antes de encolar en `outbox`; inputs resincronizados ante cambios de misión | `PatrullaRecuperacion.test.tsx` (`2/2`) verifica bloqueo sin `reportes:crear`; `reporteRecuperacionService.test.ts` (`4/4`) valida rechazo `400` antes de API; `RecuperacionReporteCierreCard.test.tsx` (`4/4`) verifica `useEffect` e input vaciable | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-03 | Integridad Offline-First en `obtenerDetalleMision`, aceptación offline de `RECUPERACION`, reconciliación en `useConnectivity` y `ConnectionStatusBadge` | Offline-First / Resiliencia / ICS | Integración | Alta | Dispositivo sin cobertura celular ejecutando aceptación o reporte de cierre de recuperación | `misionesService.ts:224,420-433,635-657,925-926`, `offlineQueue.ts:754-785`, `useConnectivity.ts:783-876` y `page.tsx:525` | Reporte offline preservado ante `GET /api/misiones/{id}`; aceptación offline fija `EN_RECUPERACION` sin `estadoIncidente`; `useConnectivity` sincroniza `reportadoPor` o revierte ante `4xx`; `actualizarPendientes()` invocado | Preservación optimista, `resolverEstadoPatrullaPorTipo` en aceptación offline, `revertirReporteRecuperacionOptimista` y `actualizarPendientes()` verificados en código y `misionesService.test.ts` (`31/31`) | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-04 | Escucha WebSocket de `recuperacion:actualizada` en `useTerrenoSocket.ts` y control de concurrencia / falsos positivos de toast en `PatrullaDetailPage` | Tiempo Real / Concurrencia | Integración | Alta | Patrulla suscrita a `patrulla:{id}` viendo detalle de misión `RECUPERACION` al recibir eventos simultáneos de cierre | `useTerrenoSocket.ts:100,116`, `useTerrenoSocket.test.ts:318-339` y `page.tsx:84-91,155-189` | Suscripción activa a `recuperacion:actualizada`; filtrado por `misionId`; guarda concurrente evitando doble `GET`/doble toast y cero falsos positivos con `mision === null` | `useTerrenoSocket.test.ts` aprueba `6/6` casos en `38ms` validando `recuperacion:actualizada`; `page.tsx` implementa refs y bloqueo `sincronizandoDetalleRef` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-05 | Sincronización íntegra del contrato `api-generated.d.ts` con OpenAPI de `sgrai-api` y derivación de tipos en servicios/offline | Contrato / Tipado | Estática / Integración | Media | Contrato `src/types/api-generated.d.ts` regenerado frente a `misionesService.ts` y `offline.ts` | Inspección de `api-generated.d.ts:4041-4068,17438-17473`, `offline.ts:20-39` y `misionesService.ts:635-657` | `api-generated.d.ts` regenerado incluyendo `recuperacion` y `esIndividual` en `GET /api/misiones/{id}` y `fechaCierre` en listado; cero casts en `d.recuperacion`; tipos derivados desde `paths`/`schemas` | `api-generated.d.ts` regenerado íntegramente; `offline.ts` deriva de `paths`/`components['schemas']`; `misionesService.ts` consume `d.recuperacion` tipado sin casts; `tsc --noEmit` con `0` errores | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| BUG-H75-PWA-06 | Alineación base de manual H75 / `contratos-terreno.md` con formulario de cierre y cumplimiento de tokens CSS (`--border-color-neutral`, `--radius-none`) | Documentación / UI CSS | Documentación / Estática | Media | Archivos `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md`, `docs/api/contratos-terreno.md` y módulos CSS de `Recuperacion*` | Verificación `grep` de `--color-border` y `border-radius`, revisión de línea 5 y secciones 2–5 en docs | Cero usos de `--color-border`; `border-radius: var(--radius-none, 0px)`; sin clases huérfanas; ruta relativa en `contratos-terreno.md:5` y sección de formulario de cierre en manual y contrato | `0` usos de `--color-border`, `border-radius: var(--radius-none, 0px)` en ambas hojas CSS, `.infoBox`/`.infoIcon` eliminados, ruta relativa en línea 5 y secciones operativas incorporadas | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-01 | Preservación de `tipoMision` y `fechaCierre` en `MisionLocal`, `sincronizarMisiones` y `obtenerDetalleMision` | Funcional / Unitaria | Unitaria | Alta | `misionesService.ts` consumiendo respuestas de `GET /api/misiones` y `GET /api/misiones/{id}` | Respuestas mock con `tipoMision: 'RECUPERACION'` y `fechaCierre: '2026-11-20T16:30:00Z'` | `MisionLocal` persiste `tipoMision`, `fechaCierre` y `datosAdicionales.tipoMision` en IndexedDB sin truncar valores | Verificado en `misionesService.ts` y suite `misionesService.test.ts` (`31/31` aprobadas en `36ms`) | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(misiones): preservar tipoMision y fechaCierre en MisionLocal y misionesService (H75) |
| CP-H75-PWA-02 | Aceptación online de misión `RECUPERACION` manteniendo `estadoPatrulla = 'EN_RECUPERACION'` sin forzar `estadoIncidente` | Funcional / ICS | Unitaria | Alta | Misión `RECUPERACION` en estado `DESPACHADA` sin incidente asociado (`incidenteId: ''`) y conexión activa | `POST /api/misiones/mis-rec-01/aceptar` con `incidente: null`, `patrulla.estado: 'EN_RECUPERACION'`, HTTP `200` | `resultado.mision.estado === 'EN_CURSO'`, `estadoPatrulla === 'EN_RECUPERACION'` y `estadoIncidente === undefined` | `misionesService.test.ts` (`31/31` aprobadas en `36ms`) verifica transición ICS exacta para `RECUPERACION` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa |
| CP-H75-PWA-03 | Renderizado de chip `'Recuperación operativa'` y actualización automática al recibir `sgrai:mision-sincronizada` en bandeja de patrulla | Funcional / Tiempo Real | Componentes | Alta | `PatrullaMisionesPage` montado con `useAuth` patrulla activa y `sincronizarMisiones` mockeado | Misión `MIS-REC-001` (`RECUPERACION`, `EN_CURSO` -> `COMPLETADA`) + `CustomEvent('sgrai:mision-sincronizada')` | Muestra chip `Recuperación operativa` en `MisionCard` y actualiza estado a `Finalizada` al recibir evento de sincronización | `PatrullaMisionesPage.test.tsx` aprueba `5/5` casos en `240ms` validando chip y transición a `Finalizada` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-04 | Aceptación de misión `RECUPERACION` desde detalle mostrando textos operativos de recuperación y vista `'En Trayecto / Recuperación'` | Funcional / UI | Componentes | Alta | `PatrullaMisionDetailPage` con misión `RECUPERACION` en estado `DESPACHADA` y permiso `misiones:terreno:verificar` | Clic en botón `Aceptar Misión` con mock `aceptarMisionPatrulla` devolviendo `EN_CURSO` y `EN_RECUPERACION` | Despliega descripción específica de recuperación antes de aceptar y transiciona a `'En Trayecto / Recuperación'` con patrulla `'En recuperación'` | `PatrullaDetailPage.test.tsx` aprueba `15/15` casos en `547ms`, incluyendo flujo de aceptación `RECUPERACION` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa |
| CP-H75-PWA-05 | Renderizado de `RecuperacionMisionEstadoCard` en estado `EN_CURSO` exponiendo el formulario de cierre en terreno | UI / Componentes | Componentes | Alta | Misión `RECUPERACION` en estado `EN_CURSO` pasada a `RecuperacionMisionEstadoCard` | Prop `mision` (`MIS-REC-101`, `estado: 'EN_CURSO'`, `tipoMision: 'RECUPERACION'`) | Renderiza `recuperacion-reporte-cierre-card`, título `'Cierre de Operativo en Terreno'`, chip `'En ejecución'` y botón `'Enviar Reporte de Cierre'` | `RecuperacionMisionEstadoCard.test.tsx` aprueba caso 1/2 (`2/2` en `158ms`) | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts |
| CP-H75-PWA-06 | Renderizado de `RecuperacionMisionEstadoCard` en estado `COMPLETADA` confirmando cierre formal, fecha de cierre y disponibilidad | UI / Componentes | Componentes | Alta | Misión `RECUPERACION` en estado `COMPLETADA` con `fechaCierre` informada | Prop `mision` (`estado: 'COMPLETADA'`, `fechaCierre: '2026-11-20T16:30:00Z'`) | Muestra `recuperacion-concluida-resumen`, chip `'Finalizada'`, `'Disponible para nueva asignación'`, fecha de cierre formateada y banner de confirmación | `RecuperacionMisionEstadoCard.test.tsx` aprueba caso 2/2 (`2/2` en `158ms`) | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-07 | Validación de resumen mínimo de 10 caracteres, apertura de modal de confirmación, cálculo de remanente y envío en `RecuperacionReporteCierreCard` | Funcional / UI | Componentes | Alta | `RecuperacionReporteCierreCard` montado con `Planchas de Zinc` (`cantidadAsignada: 20`) y `Camioneta 4x4` (`esIndividual: true`) | Resumen `'corto'` -> resumen válido (`36` chars) + consumo `15` -> confirmación en `ModalConfirmacionCierreRecuperacion` | Rechaza resumen `<10` chars; abre modal calculando remanente `5 un.`; invoca `reportarCierreRecuperacionTerreno` y dispara `onReporteEnviado` | `RecuperacionReporteCierreCard.test.tsx` aprueba `4/4` casos en `289ms` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-08 | Bloqueo en `0` de activos individuales (`esIndividual: true`) y edición vaciable de consumibles en `RecuperacionReporteCierreCard` | Funcional / UX Terreno | Componentes | Alta | `RecuperacionReporteCierreCard` montado con recurso consumible y activo individual `Camioneta 4x4` | Inspección de input `Consumido de Camioneta 4x4` y cambio de `Consumido de Planchas de Zinc` de `'20'` a `''` y luego `'15'` | Activo individual deshabilitado en `'0'` con etiqueta `'Activo individual (se reintegra íntegro)'`; input consumible admite `''` durante edición sin forzar `'0'` | `RecuperacionReporteCierreCard.test.tsx` aprueba caso 1/4 (`4/4` en `289ms`) | APROBADO | 02/12/2026 18:10 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-09 | Exclusión de formularios de triage de incidentes en detalle de misiones de tipo `RECUPERACION` | Funcional / Regla ICS | Componentes | Alta | `PatrullaMisionDetailPage` con `mision.tipoMision === 'RECUPERACION'` en `EN_CURSO` o `COMPLETADA` | Evaluación de `mostrarFormulariosTecnicos = !esRecuperacion && ...` en `page.tsx:287-290` | No monta `formularios-reporte-tecnico` (categorización, prioridad ni informe de verificación de incidentes) | `PatrullaRecuperacion.test.tsx` (`2/2` en `224ms`) confirma ausencia de `formularios-reporte-tecnico` y transición a `Finalizada` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-10 | Sincronización reactiva de KPIs (`TerrenoResumenOperativo`) y tarjeta de inicio (`TerrenoSiguienteMision`) ante `sgrai:mision-sincronizada` | Integración / UI | Componentes | Media | Componentes de inicio montados para patrulla activa con misión `RECUPERACION` | Listeners `sgrai:mision-sincronizada` en `TerrenoResumenOperativo.tsx:103` y `TerrenoSiguienteMision.tsx:63` | Refresca métricas y lista de misiones en atención sin restringir `tipoMision` en patrullas (incluye `RECUPERACION`) | Verificado en código y aprobado dentro de `TerrenoHomePage.test.tsx` en suite global (`421/421`) | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-11 | Separación arquitectónica de roles: ausencia de vistas del rol `ENCARGADO` o cierres administrativos en `sgrai-pwa` | Seguridad / Arquitectura | Estática | Alta | Repositorio `sgrai-pwa` (`web-app`) auditado en rama `feature/H75-cerrar-operativo-recuperacion` | Revisión de rutas `src/app/` y `git diff --stat develop...HEAD` | Cero vistas de `ENCARGADO` y ninguna llamada directa desde cliente móvil a `POST /api/eventos-atp/recuperacion/[id]/cerrar` | Confirmado: las rutas corresponden únicamente a `patrulla` y `cuadrilla`; cierre formal delegado a `sgrai-web`/`sgrai-api` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-12 | Análisis estático ESLint (`npm run lint`) y verificación estricta de tipos TypeScript (`npx tsc --noEmit`) | Estática / Calidad | Estática | Media | Dependencias instaladas en `web-app` sobre `HEAD` de rama H75 | Comandos `npm run lint` y `npx tsc --noEmit` | Exit code `0`, cero errores/advertencias de ESLint y cero errores de compilación TypeScript | Ambos comandos finalizaron con `exit code 0`, `0` errores y `0` advertencias | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-13 | Compilación productiva Next.js 16.3.4 (`npm run build`) y generación de rutas estáticas y dinámicas | Compilación / Build | Sistema | Alta | Código fuente completo en `feature/H75-cerrar-operativo-recuperacion` | Comando `npm run build` (`next build --webpack`) | Compilación exitosa, validación TS verde y prerenderizado completo de rutas (`8/8`) con `exit code 0` | `Compiled successfully in 4.9s`, `Finished TypeScript in 5.7s`, `Generating static pages (8/8) in 620ms`, `exit code 0` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-14 | Estándares UI/UX de terreno: cero emojis en código fuente H75, uso exclusivo de `lucide-react`, `border-radius: 0px` y objetivo táctil primario `>= 48px` | UI / UX / Accesibilidad | Estática | Media | Archivos `.tsx` y `.css` añadidos/modificados en la rama H75 | Escaneo Unicode de emojis en los 16 archivos fuente H75 e inspección de `Recuperacion*.module.css` | `0` emojis, iconos exclusivamente `lucide-react`, `border-radius: var(--radius-none, 0px)` y botón primario `size="lg"` (`54px`) | `Total emojis in H75 files: 0`; `border-radius: var(--radius-none, 0px)` aplicado y `0` usos de `--color-border` | APROBADO | 30/11/2026 13:15 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-15 | Bloqueo en UI del formulario de cierre de recuperación cuando el operador carece del permiso `reportes:crear` | Seguridad / RBAC | Componentes | Alta | `PatrullaMisionDetailPage` con usuario `PATRULLA_VERIFICADORA` cuyo `tienePermiso('reportes:crear')` retorna `false` | Renderizado de `PatrullaMisionDetailPage` con misión `mis-rec-2` (`RECUPERACION`, `EN_CURSO`) | Deshabilita textarea `'Resumen de cierre en terreno'` y botón `'Enviar Reporte de Cierre'` | `PatrullaRecuperacion.test.tsx` (`2/2` en `224ms`) verifica atributos `disabled` en ambos controles | APROBADO | 02/12/2026 18:10 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-16 | Validación previa de stock, activos individuales (`esIndividual`), encolado offline y propagación de error `409` en `reportarCierreRecuperacionTerreno` | Funcional / Offline / Servicio | Unitaria | Alta | `reporteRecuperacionService.ts` con `reportarCierreRecuperacionSchema` y mocks de `apiClient.POST` / `offlineQueue` | Consumo `1` sobre `esIndividual`, consumo `99 > 20`, modo `navigator.onLine = false` y respuesta `409` | Rechaza con `MisionServiceError(400)` sin llamar API ante excesos/individuales; encola `REPORTAR_CIERRE_RECUPERACION` offline; propaga `MisionServiceError(409)` | `reporteRecuperacionService.test.ts` aprueba `4/4` casos en `12ms` | APROBADO | 02/12/2026 18:10 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |
| CP-H75-PWA-17 | Reconciliación exitosa (`200 OK`) de acción `REPORTAR_CIERRE_RECUPERACION` en outbox actualizando `reportePatrulla` con `reportadoPor` | Offline-First / Sync | Unitaria / Integración | Alta | `useConnectivity` con acción `REPORTAR_CIERRE_RECUPERACION` encolada y misión local con `reportadoPor: null` | Respuesta `200 OK` devolviendo `reportePatrulla` con `reportadoPor: { id: 'u-1', nombre: 'Mario Patrullero' }` | Actualiza `datosAdicionales.recuperacion.reportePatrulla` en IndexedDB y limpia `sincronizacionPendiente: false` | `useConnectivity.test.ts` aprueba el caso (`36ms` en ejecución filtrada) | APROBADO | 02/12/2026 18:10 | 02/12/2026 18:10 | fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación |

---

## 4. Bloque TSV Consolidado

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H75-PWA-07	Integridad de aserción en useConnectivity.test.ts:1233 ante 409 en REPORTAR_CIERRE_RECUPERACION y fidelidad OpenAPI en mocks de reporteRecuperacionService.test.ts	Unitaria / Contrato	Unitaria	Media	Suite useConnectivity.test.ts y reporteRecuperacionService.test.ts sobre commit de fix H75	npx vitest run src/hooks/__tests__/useConnectivity.test.ts -t REPORTAR_CIERRE_RECUPERACION y revisión de reporteRecuperacionService.test.ts:74-99	Cero AssertionError en stderr, despacho completo de sgrai:outbox-synced y mocks alineados a ReportarCierreRecuperacionResponse ({ message, data: { ..., hito } }) sin as unknown as never	useConnectivity.test.ts:1233 emite AssertionError: expected true to be false en stderr (capturado por useConnectivity.ts:936); reporteRecuperacionService.test.ts:75 mockea { exito, mensaje } as unknown as never	ABIERTO	02/12/2026 18:10	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-08	Consumidor visual de sgrai:sync-error en cierre de recuperación, preservación de d.recuperacion bajo mantenerOptimista y exclusión de esIndividual en totales/respaldo	Offline-First / UI / Integridad	Integración	Alta	Rechazo 409/4xx en sincronización offline de REPORTAR_CIERRE_RECUPERACION o misión con activos esIndividual: true	Búsqueda de sgrai:sync-error en src/, inspección de misionesService.ts:724-727 y RecuperacionReporteCierreCard.tsx:103-122,153	Alerta/toast visible al recibir sgrai:sync-error; obtenerDetalleMision preserva recursos del servidor junto al reporte offline; esIndividual excluido de totales consumibles del modal y con respaldo 0	Ningún componente H75 escucha sgrai:sync-error; misionesService.ts:726 sobrescribe datosBaseMision.recuperacion con previa.datosAdicionales; modal y línea 153 mezclan/asumen consumo en esIndividual	ABIERTO	02/12/2026 18:10	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-09	Homologación de respuesta 200 OK (message y data.hito) en docs/api/contratos-terreno.md y actualización de uso GPS en H75-cierre-operativo-recuperacion-patrulla.md	Documentación / Contrato	Documentación	Media	Archivos docs/api/contratos-terreno.md y docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md frente a api-generated.d.ts	Comparación de contratos-terreno.md:487-511 vs ReportarCierreRecuperacionResponse y H75-cierre-operativo-recuperacion-patrulla.md:44-49 vs reporteRecuperacionService.ts:59	Contrato 200 OK documenta message y data.hito conforme a api-generated.d.ts; manual H75 documenta GPS opcional en el envío de cierre y elimina referencia a seguimiento pasivo	contratos-terreno.md:490-491 documenta "exito"/"mensaje" sin "hito"; manual sección 4 omite GPS en reporte de cierre y mantiene "seguimiento pasivo" en línea 49	ABIERTO	02/12/2026 18:10	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-01	Ejecución de suite PatrullaRecuperacion.test.tsx y cobertura unitaria de reporteRecuperacionService.ts / useConnectivity.ts	Funcional / Unitaria / Regresión	Integración / Unitaria	Crítica	Rama feature/H75-cerrar-operativo-recuperacion con RecuperacionMisionEstadoCard refactorizado	Comandos npm test y ejecución de las 9 suites H75/sync en Vitest	100% de pruebas en verde (exit code 0) y pruebas unitarias dedicadas para reporteRecuperacionService.ts y REPORTAR_CIERRE_RECUPERACION en useConnectivity	npm test aprueba 74/74 archivos (421/421 tests en 16.00s); reporteRecuperacionService.test.ts (4/4), PatrullaRecuperacion.test.tsx (2/2) y casos useConnectivity.test.ts creados y en verde	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-02	Validación RBAC (reportes:crear) en detalle de recuperación, esquema Zod previo a IndexedDB y sincronización reactiva de consumos	Seguridad / RBAC / Validación	Integración / Unitaria	Alta	Operador patrulla autenticado sin permiso reportes:crear o envío con consumos inválidos / activos esIndividual	Inspección y pruebas de page.tsx:513-529, reporteRecuperacion.ts, reporteRecuperacionService.ts:71-83 y RecuperacionReporteCierreCard.tsx	Formulario bloqueado sin reportes:crear; payload validado con Zod antes de encolar en outbox; inputs resincronizados ante cambios de misión	PatrullaRecuperacion.test.tsx (2/2) verifica bloqueo sin reportes:crear; reporteRecuperacionService.test.ts (4/4) valida rechazo 400 antes de API; RecuperacionReporteCierreCard.test.tsx (4/4) verifica useEffect e input vaciable	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-03	Integridad Offline-First en obtenerDetalleMision, aceptación offline de RECUPERACION, reconciliación en useConnectivity y ConnectionStatusBadge	Offline-First / Resiliencia / ICS	Integración	Alta	Dispositivo sin cobertura celular ejecutando aceptación o reporte de cierre de recuperación	misionesService.ts:224,420-433,635-657,925-926, offlineQueue.ts:754-785, useConnectivity.ts:783-876 y page.tsx:525	Reporte offline preservado ante GET /api/misiones/{id}; aceptación offline fija EN_RECUPERACION sin estadoIncidente; useConnectivity sincroniza reportadoPor o revierte ante 4xx; actualizarPendientes() invocado	Preservación optimista, resolverEstadoPatrullaPorTipo en aceptación offline, revertirReporteRecuperacionOptimista y actualizarPendientes() verificados en código y misionesService.test.ts (31/31)	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-04	Escucha WebSocket de recuperacion:actualizada en useTerrenoSocket.ts y control de concurrencia / falsos positivos de toast en PatrullaDetailPage	Tiempo Real / Concurrencia	Integración	Alta	Patrulla suscrita a patrulla:{id} viendo detalle de misión RECUPERACION al recibir eventos simultáneos de cierre	useTerrenoSocket.ts:100,116, useTerrenoSocket.test.ts:318-339 y page.tsx:84-91,155-189	Suscripción activa a recuperacion:actualizada; filtrado por misionId; guarda concurrente evitando doble GET/doble toast y cero falsos positivos con mision === null	useTerrenoSocket.test.ts aprueba 6/6 casos en 38ms validando recuperacion:actualizada; page.tsx implementa refs y bloqueo sincronizandoDetalleRef	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-05	Sincronización íntegra del contrato api-generated.d.ts con OpenAPI de sgrai-api y derivación de tipos en servicios/offline	Contrato / Tipado	Estática / Integración	Media	Contrato src/types/api-generated.d.ts regenerado frente a misionesService.ts y offline.ts	Inspección de api-generated.d.ts:4041-4068,17438-17473, offline.ts:20-39 y misionesService.ts:635-657	api-generated.d.ts regenerado incluyendo recuperacion y esIndividual en GET /api/misiones/{id} y fechaCierre en listado; cero casts en d.recuperacion; tipos derivados desde paths/schemas	api-generated.d.ts regenerado íntegramente; offline.ts deriva de paths/components['schemas']; misionesService.ts consume d.recuperacion tipado sin casts; tsc --noEmit con 0 errores	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
BUG-H75-PWA-06	Alineación base de manual H75 / contratos-terreno.md con formulario de cierre y cumplimiento de tokens CSS (--border-color-neutral, --radius-none)	Documentación / UI CSS	Documentación / Estática	Media	Archivos docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md, docs/api/contratos-terreno.md y módulos CSS de Recuperacion*	Verificación grep de --color-border y border-radius, revisión de línea 5 y secciones 2-5 en docs	Cero usos de --color-border; border-radius: var(--radius-none, 0px); sin clases huérfanas; ruta relativa en contratos-terreno.md:5 y sección de formulario de cierre en manual y contrato	0 usos de --color-border, border-radius: var(--radius-none, 0px) en ambas hojas CSS, .infoBox/.infoIcon eliminados, ruta relativa en línea 5 y secciones operativas incorporadas	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-01	Preservación de tipoMision y fechaCierre en MisionLocal, sincronizarMisiones y obtenerDetalleMision	Funcional / Unitaria	Unitaria	Alta	misionesService.ts consumiendo respuestas de GET /api/misiones y GET /api/misiones/{id}	Respuestas mock con tipoMision: RECUPERACION y fechaCierre: 2026-11-20T16:30:00Z	MisionLocal persiste tipoMision, fechaCierre y datosAdicionales.tipoMision en IndexedDB sin truncar valores	Verificado en misionesService.ts y suite misionesService.test.ts (31/31 aprobadas en 36ms)	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(misiones): preservar tipoMision y fechaCierre en MisionLocal y misionesService (H75)
CP-H75-PWA-02	Aceptación online de misión RECUPERACION manteniendo estadoPatrulla = EN_RECUPERACION sin forzar estadoIncidente	Funcional / ICS	Unitaria	Alta	Misión RECUPERACION en estado DESPACHADA sin incidente asociado (incidenteId vacío) y conexión activa	POST /api/misiones/mis-rec-01/aceptar con incidente: null, patrulla.estado: EN_RECUPERACION, HTTP 200	resultado.mision.estado === EN_CURSO, estadoPatrulla === EN_RECUPERACION y estadoIncidente === undefined	misionesService.test.ts (31/31 aprobadas en 36ms) verifica transición ICS exacta para RECUPERACION	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa
CP-H75-PWA-03	Renderizado de chip Recuperación operativa y actualización automática al recibir sgrai:mision-sincronizada en bandeja de patrulla	Funcional / Tiempo Real	Componentes	Alta	PatrullaMisionesPage montado con useAuth patrulla activa y sincronizarMisiones mockeado	Misión MIS-REC-001 (RECUPERACION, EN_CURSO -> COMPLETADA) + CustomEvent(sgrai:mision-sincronizada)	Muestra chip Recuperación operativa en MisionCard y actualiza estado a Finalizada al recibir evento de sincronización	PatrullaMisionesPage.test.tsx aprueba 5/5 casos en 240ms validando chip y transición a Finalizada	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-04	Aceptación de misión RECUPERACION desde detalle mostrando textos operativos de recuperación y vista En Trayecto / Recuperación	Funcional / UI	Componentes	Alta	PatrullaMisionDetailPage con misión RECUPERACION en estado DESPACHADA y permiso misiones:terreno:verificar	Clic en botón Aceptar Misión con mock aceptarMisionPatrulla devolviendo EN_CURSO y EN_RECUPERACION	Despliega descripción específica de recuperación antes de aceptar y transiciona a En Trayecto / Recuperación con patrulla En recuperación	PatrullaDetailPage.test.tsx aprueba 15/15 casos en 547ms, incluyendo flujo de aceptación RECUPERACION	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa
CP-H75-PWA-05	Renderizado de RecuperacionMisionEstadoCard en estado EN_CURSO exponiendo el formulario de cierre en terreno	UI / Componentes	Componentes	Alta	Misión RECUPERACION en estado EN_CURSO pasada a RecuperacionMisionEstadoCard	Prop mision (MIS-REC-101, estado: EN_CURSO, tipoMision: RECUPERACION)	Renderiza recuperacion-reporte-cierre-card, título Cierre de Operativo en Terreno, chip En ejecución y botón Enviar Reporte de Cierre	RecuperacionMisionEstadoCard.test.tsx aprueba caso 1/2 (2/2 en 158ms)	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts
CP-H75-PWA-06	Renderizado de RecuperacionMisionEstadoCard en estado COMPLETADA confirmando cierre formal, fecha de cierre y disponibilidad	UI / Componentes	Componentes	Alta	Misión RECUPERACION en estado COMPLETADA con fechaCierre informada	Prop mision (estado: COMPLETADA, fechaCierre: 2026-11-20T16:30:00Z)	Muestra recuperacion-concluida-resumen, chip Finalizada, Disponible para nueva asignación, fecha de cierre formateada y banner de confirmación	RecuperacionMisionEstadoCard.test.tsx aprueba caso 2/2 (2/2 en 158ms)	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-07	Validación de resumen mínimo de 10 caracteres, apertura de modal de confirmación, cálculo de remanente y envío en RecuperacionReporteCierreCard	Funcional / UI	Componentes	Alta	RecuperacionReporteCierreCard montado con Planchas de Zinc (cantidadAsignada: 20) y Camioneta 4x4 (esIndividual: true)	Resumen corto -> resumen válido (36 chars) + consumo 15 -> confirmación en ModalConfirmacionCierreRecuperacion	Rechaza resumen <10 chars; abre modal calculando remanente 5 un.; invoca reportarCierreRecuperacionTerreno y dispara onReporteEnviado	RecuperacionReporteCierreCard.test.tsx aprueba 4/4 casos en 289ms	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-08	Bloqueo en 0 de activos individuales (esIndividual: true) y edición vaciable de consumibles en RecuperacionReporteCierreCard	Funcional / UX Terreno	Componentes	Alta	RecuperacionReporteCierreCard montado con recurso consumible y activo individual Camioneta 4x4	Inspección de input Consumido de Camioneta 4x4 y cambio de Consumido de Planchas de Zinc de 20 a vacío y luego 15	Activo individual deshabilitado en 0 con etiqueta Activo individual (se reintegra íntegro); input consumible admite vacío durante edición sin forzar 0	RecuperacionReporteCierreCard.test.tsx aprueba caso 1/4 (4/4 en 289ms)	APROBADO	02/12/2026 18:10	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-09	Exclusión de formularios de triage de incidentes en detalle de misiones de tipo RECUPERACION	Funcional / Regla ICS	Componentes	Alta	PatrullaMisionDetailPage con mision.tipoMision === RECUPERACION en EN_CURSO o COMPLETADA	Evaluación de mostrarFormulariosTecnicos = !esRecuperacion && ... en page.tsx:287-290	No monta formularios-reporte-tecnico (categorización, prioridad ni informe de verificación de incidentes)	PatrullaRecuperacion.test.tsx (2/2 en 224ms) confirma ausencia de formularios-reporte-tecnico y transición a Finalizada	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-10	Sincronización reactiva de KPIs (TerrenoResumenOperativo) y tarjeta de inicio (TerrenoSiguienteMision) ante sgrai:mision-sincronizada	Integración / UI	Componentes	Media	Componentes de inicio montados para patrulla activa con misión RECUPERACION	Listeners sgrai:mision-sincronizada en TerrenoResumenOperativo.tsx:103 y TerrenoSiguienteMision.tsx:63	Refresca métricas y lista de misiones en atención sin restringir tipoMision en patrullas (incluye RECUPERACION)	Verificado en código y aprobado dentro de TerrenoHomePage.test.tsx en suite global (421/421)	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-11	Separación arquitectónica de roles: ausencia de vistas del rol ENCARGADO o cierres administrativos en sgrai-pwa	Seguridad / Arquitectura	Estática	Alta	Repositorio sgrai-pwa (web-app) auditado en rama feature/H75-cerrar-operativo-recuperacion	Revisión de rutas src/app/ y git diff --stat develop...HEAD	Cero vistas de ENCARGADO y ninguna llamada directa desde cliente móvil a POST /api/eventos-atp/recuperacion/[id]/cerrar	Confirmado: las rutas corresponden únicamente a patrulla y cuadrilla; cierre formal delegado a sgrai-web/sgrai-api	APROBADO	30/11/2026 13:15	02/12/2026 18:10	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-12	Análisis estático ESLint (npm run lint) y verificación estricta de tipos TypeScript (npx tsc --noEmit)	Estática / Calidad	Estática	Media	Dependencias instaladas en web-app sobre HEAD de rama H75	Comandos npm run lint y npx tsc --noEmit	Exit code 0, cero errores/advertencias de ESLint y cero errores de compilación TypeScript	Ambos comandos finalizaron con exit code 0, 0 errores y 0 advertencias	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-13	Compilación productiva Next.js 16.3.4 (npm run build) y generación de rutas estáticas y dinámicas	Compilación / Build	Sistema	Alta	Código fuente completo en feature/H75-cerrar-operativo-recuperacion	Comando npm run build (next build --webpack)	Compilación exitosa, validación TS verde y prerenderizado completo de rutas (8/8) con exit code 0	Compiled successfully in 4.9s, Finished TypeScript in 5.7s, Generating static pages (8/8) in 620ms, exit code 0	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-14	Estándares UI/UX de terreno: cero emojis en código fuente H75, uso exclusivo de lucide-react, border-radius 0px y objetivo táctil primario >= 48px	UI / UX / Accesibilidad	Estática	Media	Archivos .tsx y .css añadidos/modificados en la rama H75	Escaneo Unicode de emojis en los 16 archivos fuente H75 e inspección de Recuperacion*.module.css	0 emojis, iconos exclusivamente lucide-react, border-radius: var(--radius-none, 0px) y botón primario size="lg" (54px)	Total emojis in H75 files: 0; border-radius: var(--radius-none, 0px) aplicado y 0 usos de --color-border	APROBADO	30/11/2026 13:15	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-15	Bloqueo en UI del formulario de cierre de recuperación cuando el operador carece del permiso reportes:crear	Seguridad / RBAC	Componentes	Alta	PatrullaMisionDetailPage con usuario PATRULLA_VERIFICADORA cuyo tienePermiso('reportes:crear') retorna false	Renderizado de PatrullaMisionDetailPage con misión mis-rec-2 (RECUPERACION, EN_CURSO)	Deshabilita textarea Resumen de cierre en terreno y botón Enviar Reporte de Cierre	PatrullaRecuperacion.test.tsx (2/2 en 224ms) verifica atributos disabled en ambos controles	APROBADO	02/12/2026 18:10	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-16	Validación previa de stock, activos individuales (esIndividual), encolado offline y propagación de error 409 en reportarCierreRecuperacionTerreno	Funcional / Offline / Servicio	Unitaria	Alta	reporteRecuperacionService.ts con reportarCierreRecuperacionSchema y mocks de apiClient.POST / offlineQueue	Consumo 1 sobre esIndividual, consumo 99 > 20, modo navigator.onLine = false y respuesta 409	Rechaza con MisionServiceError(400) sin llamar API ante excesos/individuales; encola REPORTAR_CIERRE_RECUPERACION offline; propaga MisionServiceError(409)	reporteRecuperacionService.test.ts aprueba 4/4 casos en 12ms	APROBADO	02/12/2026 18:10	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
CP-H75-PWA-17	Reconciliación exitosa (200 OK) de acción REPORTAR_CIERRE_RECUPERACION en outbox actualizando reportePatrulla con reportadoPor	Offline-First / Sync	Unitaria / Integración	Alta	useConnectivity con acción REPORTAR_CIERRE_RECUPERACION encolada y misión local con reportadoPor: null	Respuesta 200 OK devolviendo reportePatrulla con reportadoPor: { id: u-1, nombre: Mario Patrullero }	Actualiza datosAdicionales.recuperacion.reportePatrulla en IndexedDB y limpia sincronizacionPendiente: false	useConnectivity.test.ts aprueba el caso (36ms en ejecución filtrada)	APROBADO	02/12/2026 18:10	02/12/2026 18:10	fix(h75): resolver observaciones QA en seguimiento y reporte de recuperación
```

---

## 5. Guía de Ejecución y Replicabilidad Paso a Paso (Ciclo Re-Test)

Todos los comandos se ejecutan desde la raíz del repositorio `web-app` (`sgrai-pwa`) sobre la rama `feature/H75-cerrar-operativo-recuperacion`.

### 5.1 Suite completa de Vitest (`npm test`)

```bash
npm test
```

Salida real obtenida (`02/12/2026 18:11`):

```text
 RUN  v3.2.7 /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app

 ✓ src/test/setup.test.ts (1 test) 2ms
 ✓ src/services/__tests__/reporteRecuperacionService.test.ts (4 tests) 17ms
 ...
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx (3 tests) 1115ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaPrioridad.test.tsx (4 tests) 1317ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (11 tests) 1047ms

 Test Files  74 passed (74)
      Tests  421 passed (421)
   Start at  18:11:34
   Duration  16.00s (transform 7.43s, setup 20.03s, collect 33.89s, tests 32.38s, environment 94.68s, prepare 11.16s)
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

Salida real obtenida (`02/12/2026 18:12`):

```text
 ✓ src/services/__tests__/reporteRecuperacionService.test.ts (4 tests) 11ms
 ✓ src/services/__tests__/misionesService.test.ts (31 tests) 36ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (6 tests) 38ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests) 168ms
 ✓ src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx (2 tests) 165ms
 ✓ src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx (4 tests) 277ms
 ✓ src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx (5 tests) 240ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx (2 tests) 215ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (15 tests) 547ms

 Test Files  9 passed (9)
      Tests  89 passed (89)
   Start at  18:12:25
   Duration  2.63s (transform 1.68s, setup 1.60s, collect 5.19s, tests 1.70s, environment 6.21s, prepare 886ms)
```

Evidencia puntual de `BUG-H75-PWA-07` ejecutando el filtro de `useConnectivity.test.ts`:

```bash
npx vitest run src/hooks/__tests__/useConnectivity.test.ts -t "REPORTAR_CIERRE_RECUPERACION"
```

Salida real observada (`02/12/2026 18:12`):

```text
stderr | src/hooks/__tests__/useConnectivity.test.ts > useConnectivity hook > revierte reporte optimista y emite sgrai:sync-error cuando REPORTAR_CIERRE_RECUPERACION recibe 409
[OfflineQueue] Error durante la sincronización: AssertionError: expected true to be false // Object.is equality
    at /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/hooks/__tests__/useConnectivity.test.ts:1233:18 {
  actual: true,
  expected: false,
  showDiff: true,
  operator: 'strictEqual'
}

 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests | 18 skipped) 48ms
```

Ejecución exclusiva de las 5 suites focalizadas de recuperación y Socket.io (`02/12/2026 18:15`):

```bash
npx vitest run \
  src/services/__tests__/reporteRecuperacionService.test.ts \
  src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx \
  src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx' \
  src/hooks/__tests__/useTerrenoSocket.test.ts
```

Salida real observada (`18/18` en `2.29s`):

```text
 ✓ src/services/__tests__/reporteRecuperacionService.test.ts (4 tests) 12ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (6 tests) 38ms
 ✓ src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx (2 tests) 158ms
 ✓ src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx (4 tests) 289ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx (2 tests) 224ms

 Test Files  5 passed (5)
      Tests  18 passed (18)
   Start at  18:15:44
   Duration  2.29s (transform 1.04s, setup 724ms, collect 2.68s, tests 720ms, environment 3.07s, prepare 367ms)
```

### 5.3 Verificación estática (ESLint, TypeScript, Build de producción y auditoría de emojis/CSS)

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Salidas reales obtenidas (`02/12/2026 18:12`):
- `npm run lint`: `exit code 0` (`0` errores, `0` advertencias).
- `npx tsc --noEmit`: `exit code 0` (`0` errores).
- `npm run build`: `exit code 0` (`✓ Compiled successfully in 4.9s`, `✓ Finished TypeScript in 5.7s`, `✓ Generating static pages using 11 workers (8/8) in 620ms`).

Auditoría de emojis, `next/font/google` y tokens CSS sobre los archivos H75:

```bash
grep -rn "next/font/google" src/ || echo "OK: sin Google Fonts"
grep -rn "color-border" src/components/misiones/Recuperacion*.css || echo "NO_COLOR_BORDER_IN_H75"
grep -rn "border-radius" src/components/misiones/Recuperacion*.css
```

Salidas reales obtenidas (`02/12/2026`):
- `OK: sin Google Fonts`
- `Total emojis in H75 files: 0`
- `NO_COLOR_BORDER_IN_H75`
- `RecuperacionMisionEstadoCard.module.css:14`: `border-radius: var(--radius-none, 0px);`
- `RecuperacionReporteCierreCard.module.css:7, 55, 90`: `border-radius: var(--radius-none, 0px);`

### 5.4 Verificación de contratos HTTP (`cURL`) contra `sgrai-api`

Comprobación de disponibilidad de servicios locales en la sesión del `02/12/2026 18:11`:

```bash
curl -s -o /dev/null -w "4001:%{http_code}\n" --max-time 2 http://localhost:4001/openapi.json || true
curl -s -o /dev/null -w "3001:%{http_code}\n" --max-time 2 http://localhost:3001/openapi.json || true
curl -s -o /dev/null -w "3002:%{http_code}\n" --max-time 2 http://localhost:3002/terreno/login || true
```

Salida real obtenida (`02/12/2026 18:11`):

```text
4001:000
3001:000
3002:000
```

*(Sin procesos locales activos en los puertos `4001`, `3001` ni `3002` durante la sesión de Re-Test; se mantienen los comandos cURL y el esquema esperado conforme al contrato OpenAPI vigente `ReportarCierreRecuperacionResponse` en `src/types/api-generated.d.ts:17450-17473`.)*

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

Respuesta contractual esperada (`200 OK`, según `ReportarCierreRecuperacionResponse` en `src/types/api-generated.d.ts:17450-17473`):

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
      "reportadoEn": "2026-12-02T18:10:00.000Z",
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
      "creadoEn": "2026-12-02T18:10:00.000Z"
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

Respuesta contractual esperada: `HTTP 403 Forbidden` (acceso restringido al rol `ENCARGADO` en `sgrai-web`/`sgrai-api`).

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación / Regla (HU-75) | Responsabilidad Arquitectónica | Cobertura en `sgrai-pwa` | Estado Re-Test (`02/12/2026`) | Referencia |
|---|---|---|---|---|
| **CA-1:** En el detalle del operativo `EN_EJECUCION`, acción `'Declarar Concluido'` disponible para `ENCARGADO` | `sgrai-web` (Centro de Mando) | Fuera de alcance en PWA (`CP-H75-PWA-11`). En terreno, el formulario de cierre queda protegido por `reportes:crear` (`CP-H75-PWA-15`, `BUG-H75-PWA-02`) | Aprobado | `CP-H75-PWA-05`, `CP-H75-PWA-09`, `CP-H75-PWA-11`, `CP-H75-PWA-15`, `BUG-H75-PWA-02` |
| **CA-2:** Confirmación explícita mediante modal requiriendo resumen de cierre | `sgrai-web` (Encargado) + contraparte terreno en `sgrai-pwa` | `ModalConfirmacionCierreRecuperacion` y `validarReporteCierreRecuperacion` validan resumen `10..2000` y consumos, pero el modal incluye `esIndividual` en totales consumibles (`BUG-H75-PWA-08`) | Observado (`BUG-H75-PWA-08`) | `CP-H75-PWA-07`, `CP-H75-PWA-08`, `CP-H75-PWA-16`, `BUG-H75-PWA-02`, `BUG-H75-PWA-08` |
| **CA-3:** Transacción atómica en API: `recuperacion.estado = 'COMPLETADA'`, reintegro de `recurso.cantidad_en_uso` y transición de patrullas a `DISPONIBLE` | `sgrai-api` (Backend / PostgreSQL) + reflejo terreno en `sgrai-pwa` | Cierre formal reflejado en PWA (`CP-H75-PWA-06`), preservación optimista (`BUG-H75-PWA-03`) y sync `200` (`CP-H75-PWA-17`), pero sin listener `sgrai:sync-error` ante rechazo `409`/`4xx` y con sobrescritura de `d.recuperacion` en `misionesService.ts:726` (`BUG-H75-PWA-08`) | Observado (`BUG-H75-PWA-08`) | `CP-H75-PWA-01`, `CP-H75-PWA-02`, `CP-H75-PWA-06`, `CP-H75-PWA-17`, `BUG-H75-PWA-03`, `BUG-H75-PWA-08` |
| **CA-4:** Emisión WebSocket `recuperacion:actualizada` a salas `encargado` y `mapa` (y sincronización hacia patrulla) | `sgrai-api` (Socket.io) + escucha reactiva en `sgrai-pwa` | `useTerrenoSocket` suscrito a `recuperacion:actualizada` y `PatrullaMisionDetailPage` protegido contra doble `GET`/doble toast (`BUG-H75-PWA-04`, `CP-H75-PWA-03`, `CP-H75-PWA-10`) | Aprobado | `CP-H75-PWA-03`, `CP-H75-PWA-10`, `BUG-H75-PWA-04` |
| **Calidad, Contratos OpenAPI, Testing y Documentación de Terreno** | Transversal (`sgrai-pwa`) | `api-generated.d.ts` regenerado (`BUG-H75-PWA-05`), `lint`/`tsc`/`build` verdes (`CP-H75-PWA-12`, `CP-H75-PWA-13`, `CP-H75-PWA-14`), pero `useConnectivity.test.ts:1233` falla en `stderr` (`BUG-H75-PWA-07`) y `contratos-terreno.md` / manual H75 mantienen discrepancias (`BUG-H75-PWA-09`) | Observado (`BUG-H75-PWA-07`, `BUG-H75-PWA-09`) | `BUG-H75-PWA-01`, `BUG-H75-PWA-05`, `BUG-H75-PWA-06`, `BUG-H75-PWA-07`, `BUG-H75-PWA-09` |
