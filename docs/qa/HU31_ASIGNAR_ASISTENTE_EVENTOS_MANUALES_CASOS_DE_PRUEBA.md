# Auditoría Técnica y Matriz de Casos de Prueba — HU-31: Asignar Asistente Social a Eventos Manuales (Contraparte de Terreno `sgrai-pwa`)

**Estándar:** IEEE 829 (Test Plan and Test Results Report)  
**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h31-asignar-asistente-eventos-manuales`  
**Historia de Usuario:** HU-31 — Asignar Asistente Social a Eventos Manuales de Asistencia Social (H28) y estandarización del catastro preliminar por familia para derivación social  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `30/11/2026 13:45 -03:00`  
**Fecha y Hora de Re-Test Intermedio:** `02/12/2026 18:36 -03:00`  
**Fecha y Hora de Re-Test Final:** `05/12/2026 20:20 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, React Testing Library v16.3.3, JSDOM, Fake IndexedDB, TypeScript v5 (`tsc --noEmit`), Next.js 16.3.4 (Webpack), ESLint v9  
**Dictamen de Auditoría:** **APROBADO PARA INTEGRACIÓN A `develop` (`0` defectos abiertos; `8/8` defectos `CORREGIDO`; `12/12` casos funcionales `APROBADO`; `73/73` archivos y `449/449` pruebas automatizadas en verde)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación estricta de roles del sistema SGRAI, el repositorio `sgrai-pwa` atiende exclusivamente a los roles de terreno **Patrulla Verificadora** (`PATRULLA_VERIFICADORA`) y **Delegado de Cuadrilla** (`DELEGADO_CUADRILLA`). Las vistas administrativas del rol **Encargado** —en particular `/gestion/asistente-social`, el modal selector de profesionales con rol `ASISTENTE_SOCIAL` en estado `disponible`, la mutación `PATCH /api/eventos-atp/asistencia-social/{id}` con permiso RBAC `asistencia_social:crear` y la difusión del evento WebSocket `asistencia_social:actualizada`— pertenecen a `sgrai-web` y `sgrai-api`, quedando excluidas del cliente móvil.

Dentro de la rama `feature/h31-asignar-asistente-eventos-manuales` de `sgrai-pwa`, se audita la contraparte operativa en terreno que alimenta el ciclo de derivación social hacia HU-28 / HU-31 y los ajustes técnicos incorporados en la rama:

1. **Reutilización del catastro preliminar por familia (H38 → H39) y contacto condicional:** Extracción del componente reutilizable `FamiliasTerrenoSection`, captura de datos preliminares de contacto por familia (`contactoNombre`, `contactoTelefono`, `contactoRut`) con obligatoriedad condicional al activar **Requiere Asistencia Social (Levantamiento Ficha FIBE)** en el cierre de verificación (H39), y delimitación explícita respecto a la FIBE formal.
2. **Validación de coherencia demográfica:** Restricciones de subgrupos vulnerables respecto del tamaño del núcleo familiar (`cantidadNinos + cantidadAdultosMayores <= nucleoFamiliarTotal`, `personasDiscapacitadas <= nucleoFamiliarTotal`, `personasElectrodependientes <= nucleoFamiliarTotal` con tope `500` por familia y en total raíz), validación de longitud preventiva y validación Módulo 11 para RUT preliminar opcional.
3. **Alineación de `PageProps` en Cuadrilla con Next.js 16:** Actualización del tipado `params: Promise<{ id: string }>` en `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` y su suite de pruebas.
4. **Aislamiento de roles:** Verificación de que no se hayan introducido vistas, rutas ni contratos del rol `ENCARGADO` en `sgrai-pwa`.

---

## 1. Resumen Ejecutivo

En el ciclo de **Re-Test Final** ejecutado el `05/12/2026` tras la sincronización adicional con `develop` y la incorporación de las correcciones de cierre en el componente, esquemas y servicio de verificación, se comprobó la **subsanación íntegra de los `2` defectos pendientes** (`BUG-H31-PWA-03` residual y `BUG-H31-PWA-08`), alcanzando el **100 % de conformidad** sobre los `8` hallazgos levantados y los `12` casos funcionales base (`20/20` ítems cerrados):

- **Subsanación de `BUG-H31-PWA-03` (Alta — `CORREGIDO`):** Se incorporó el predicado `esFamiliaVaciaPlaceholder` en `src/lib/validations/prioridad.ts`, el filtrado reactivo `familiasConDatos` / `familiasParaEnvio` en `src/components/misiones/EvaluacionReporteCierreCard.tsx` y `familiasEfectivas` en `src/services/reporteVerificacionService.ts`. Cuando `requiere_asistencia_social` es `false` y únicamente existe una tarjeta placeholder vacía (`nucleoFamiliarTotal: 0`, `SIN_DANO` y campos de texto vacíos), la PWA omite la propiedad `familias` del payload de mutación y preserva íntegro el conteo manual `personas_afectadas` ingresado por la patrulla, evitando la sobrescritura silenciosa a `0` en `sgrai-api`. Si existen familias con datos reales, `personas_afectadas` se bloquea automáticamente y refleja la suma consolidada de integrantes.
- **Subsanación de `BUG-H31-PWA-08` (Media — `CORREGIDO`):** Se homologó el total raíz `personasElectrodependientes` en `evaluacionTerrenoBaseSchema` mediante `contadorElectrodependientesSchema` (`max(500)`), se añadió validación preventiva en `EvaluacionPrioridadCard.handlePreConfirmar` para sumas multi-familia superiores a `500`, se incorporó la verificación de longitudes máximas en `validarCoherenciaFamiliaTerreno` (`referencia <= 120`, `contactoNombre <= 150`, `contactoTelefono <= 50`, `contactoRut <= 20`) con enfoque automático a `#fam-contacto-*-${fam.id}` y se agregaron atributos `maxLength` (`150`, `50` y `20`) en `FamiliasTerrenoSection.tsx`.
- **Verificación integral:** Suite completa Vitest en verde (`73` archivos / `449` pruebas aprobadas en `14.30s`), subconjunto dirigido H31/H38/H39/RUT/Cuadrilla en verde (`12` archivos / `86` pruebas aprobadas en `4.74s`), comprobación estricta TypeScript (`tsc --noEmit`: `exit 0`), ESLint (`0` errores y `0` advertencias), build productivo Next.js 16.3.4 (`exit 0`, `8/8` páginas estáticas), sincronización con `develop` (`0` commits detrás, `0` conflictos vía `git merge-tree`), contratos OpenAPI actualizados y auditoría visual/estática sin hallazgos.

| Indicador / Verificación | Auditoría Inicial (`30/11/2026`) | Re-Test Intermedio (`02/12/2026`) | Re-Test Final (`05/12/2026`) | Observación Técnica |
|---|---|---|---|---|
| Total de ítems en matriz (HU-31 PWA) | `19` ítems (`7` defectos + `12` casos) | `20` ítems (`8` defectos + `12` casos) | `20` ítems (`8` defectos + `12` casos) | `8/8` defectos `CORREGIDO`, `0` `ABIERTO`, `12/12` `APROBADO` |
| Defectos abiertos por severidad | `2` Crítica, `3` Alta, `2` Media | `0` Crítica, `1` Alta, `1` Media | `0` Crítica, `0` Alta, `0` Media | Cierre total de `BUG-H31-PWA-03` y `BUG-H31-PWA-08` |
| Suite automatizada completa (`npm test`) | `56` archivos / `271` tests (`10.82s`) | `71` archivos / `412` tests (`22.88s`) | `73` archivos / `449` tests (`14.30s`) | `100 %` aprobados incluyendo regresiones y sincronización `develop` |
| Subconjunto dirigido H31 / H38 / H39 / RUT / Cuadrilla | `10` archivos / `54` tests | `11` archivos / `76` tests (`3.33s`) | `12` archivos / `86` tests (`4.74s`) | `86/86` aprobados incluyendo `rut.test.ts` (`4/4`) y nuevos casos |
| Análisis estático ESLint (`npm run lint`) | `0` errores, `1` advertencia (`exit 0`) | `0` errores, `0` advertencias (`exit 0`) | `0` errores, `0` advertencias (`exit 0`) | Sin errores ni advertencias |
| Verificación de tipos (`npx tsc --noEmit`) | `0` errores (`exit 0`) | `0` errores (`exit 0`) | `0` errores (`exit 0`) | Contratos OpenAPI y vistas sin errores de compilación |
| Build de producción (`npm run build`) | Aprobado (`exit 0`, `11.9s`) | Aprobado (`exit 0`, `20.4s`) | Aprobado (`exit 0`, `4.2s` compile / `8.8s` trace) | `8/8` páginas estáticas generadas con Next.js 16.3.4 (Webpack) |
| Estado frente a `develop` (`git merge-tree`) | **FALLIDO** (`105` detrás, `6` conflictos) | **APROBADO** (`0` detrás, `0` conflictos) | **APROBADO** (`0` detrás, `0` conflictos) | `0\t10` respecto a `develop`, integración limpia |
| Auditoría visual y estática (`src/`) | `7` usos de `--color-border` inexistente | Limpio (`0` hallazgos) | Limpio (`0` hallazgos) | `0` emojis, `0` `any`, `0` `next/font/google`, `0` bypass demo |

---

## 2. Registro Técnico de Defectos

### BUG-H31-PWA-01 — Divergencia severa con `develop` (`6` archivos en conflicto), OpenAPI `api-generated.d.ts` desactualizado y regresión a `fetch()` con bypass `DEV_PATRULLA_TOKEN`
- **Severidad:** Crítica (Bloqueante de integración y contrato)
- **Estado:** **CORREGIDO (Verificado en Re-Test — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/types/api-generated.d.ts` (líneas 6348, 6904, 15896, 16346, 16407)
  - `src/types/offline.ts`
  - `src/services/prioridadService.ts`
  - `src/services/reporteVerificacionService.ts`
  - `src/services/misionesService.ts`
- **Evidencia de Remediación en Re-Test Final:**
  - `git merge-tree $(git merge-base develop HEAD) develop HEAD` reportó `0` conflictos (`git rev-list --left-right --count develop...HEAD`: `0\t10`).
  - `api-generated.d.ts` incluye `FamiliaAfectadaInput`, `CrearReporteVerificacionInput.familias`, `/api/eventos-atp/asistencia-social` y `/api/eventos-atp/asistencia-social/{id}`.
  - `offline.ts` deriva sus payloads desde los esquemas OpenAPI generados; `src/services/` no contiene referencias a `DEV_PATRULLA_TOKEN` ni `esModoDemoLocal` (`OK: sin bypass demo en services`).

---

### BUG-H31-PWA-02 — Totales y prioridad sugerida congelados al decrementar contadores de una sola familia en `EvaluacionPrioridadCard`
- **Severidad:** Crítica (Corrupción de cálculo operativo y payload)
- **Estado:** **CORREGIDO (Verificado en Re-Test — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/lib/validations/prioridad.ts`
  - `src/components/misiones/EvaluacionPrioridadCard.tsx`
  - `src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx` (`13/13` aprobados)
  - `src/lib/validations/__tests__/prioridad.test.ts` (`13/13` aprobados)
- **Evidencia de Remediación en Re-Test Final:**
  - `consolidarEvaluacionFamilias` calcula todos los totales agregados directamente desde `evaluacion.familias`.
  - Verificado en ejecución Node (`RETEST_DECREMENTO`: `{"obtenidoNucleo":3,"obtenidoNinos":1,"prioridadObtenida":"BAJA"}`) y en la suite `EvaluacionPrioridadCard.test.tsx` (`13/13` aprobados).

---

### BUG-H31-PWA-03 — Pérdida y desincronización de `familias` en la reutilización H38 → H39, hidratación post-cierre y envío de familia vacía (`nucleoFamiliarTotal: 0`) sobrescribiendo `personas_afectadas` manual
- **Severidad:** Alta
- **Estado:** **CORREGIDO (Verificado en Re-Test Final — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/lib/validations/prioridad.ts` (`esFamiliaVaciaPlaceholder`, línea 167)
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (`familiasConDatos`, `tieneFamiliasDeclaradas`, `familiasParaEnvio`, líneas 107, 165–173, 256–262, 385, 714, 887–898, 990)
  - `src/services/reporteVerificacionService.ts` (`familiasEfectivas`, `personasAfectadasFinal`, líneas 8, 257–278, 301–305)
  - `src/lib/validations/__tests__/prioridad.test.ts` (`13/13` aprobados)
  - `src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx` (`10/10` aprobados)
  - `src/services/__tests__/reporteVerificacionService.test.ts` (`6/6` aprobados)
- **Evidencia de Remediación en Re-Test Final:**
  - `esFamiliaVaciaPlaceholder` identifica con precisión tarjetas vacías sin integrantes (`nucleoFamiliarTotal: 0`, subgrupos en `0`, `nivelCompromisoVivienda === 'SIN_DANO'` y campos de texto vacíos).
  - En `EvaluacionReporteCierreCard.tsx`, cuando `requiere_asistencia_social` es `false` y solo existen tarjetas vacías (`familiasConDatos.length === 0`), se excluye el placeholder en `familiasParaEnvio` y se mantiene editable `personas_afectadas`; si existen familias con datos reales, `personas_afectadas` se calcula y bloquea automáticamente.
  - En `reporteVerificacionService.ts`, `familiasEfectivas` filtra tarjetas vacías cuando `requiere_asistencia_social` es `false`, omite `familias` del payload cuando `familiasEfectivas.length === 0` y conserva el conteo manual en `personasAfectadasFinal`.
  - Verificado en Node (`RETEST_BUG_03`: `{"placeholderDetectado":true,"familiasEfectivasSinSocial":0,"pwaValidadoOk":true,"pwaPersonasAfectadas":7,"pwaEnviaFamiliasLength":0}`) y en las pruebas unitarias e integración agregadas.

---

### BUG-H31-PWA-04 — Omisión de validación previa de RUT/familias en `EvaluacionPrioridadCard` y divergencia de validación RUT/límites PWA vs `sgrai-api`
- **Severidad:** Alta
- **Estado:** **CORREGIDO (Verificado en Re-Test — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/components/misiones/EvaluacionPrioridadCard.tsx`
  - `src/lib/validations/rut.ts`
  - `src/lib/validations/rut.test.ts` (`4/4` aprobados)
  - `src/lib/validations/prioridad.ts`
  - `src/services/reporteVerificacionService.ts`
  - `src/lib/validations/__tests__/prioridad.test.ts` (`13/13` aprobados)
- **Evidencia de Remediación en Re-Test Final:**
  - `EvaluacionPrioridadCard.handlePreConfirmar` bloquea la apertura del modal ante errores en `validarCoherenciaFamiliaTerreno(fam, false)` y enfoca el campo afectado.
  - `validarRutChileno` exige `/^\d{7,8}[0-9K]$/` con dígito verificador Módulo 11, y `familiaAfectadaSchema` / `reporteVerificacionService.ts` normalizan RUT válidos al formato canónico sin puntos (`12345678-5`).
  - Verificado en Node (`RETEST_RUT_Y_LIMITES`: `{"basuraAceptada":false,"rutNormalizado":"12345678-5","electro501Aceptado":false}`) y en `rut.test.ts` (`4/4`).

---

### BUG-H31-PWA-05 — Deficiencias de control de límites, visibilidad de errores demográficos y alertas duplicadas en `FamiliasTerrenoSection` y `EvaluacionReporteCierreCard`
- **Severidad:** Alta
- **Estado:** **CORREGIDO (Verificado en Re-Test — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx`
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx`
  - `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx` (`5/5` aprobados)
  - `src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx` (`10/10` aprobados)
- **Evidencia de Remediación en Re-Test Final:**
  - `FamiliasTerrenoSection` aplica piso `1` cuando `contactoObligatorio` está activo, corrige familias con `nucleoFamiliarTotal < 1` al activar FIBE y renderiza las alertas de coherencia demográfica (`cantidadNinos`, `personasDiscapacitadas`, `personasElectrodependientes`).
  - `EvaluacionReporteCierreCard` unifica el feedback visual sin alertas duplicadas y redirige el foco hacia el primer campo inválido al confirmar.

---

### BUG-H31-PWA-06 — Cobertura de pruebas incompleta (`FamiliasTerrenoSection`), token CSS inexistente `--color-border` y advertencia ESLint activa
- **Severidad:** Media
- **Estado:** **CORREGIDO (Verificado en Re-Test — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx` (`5/5` aprobados en `536ms`)
  - `src/components/misiones/FamiliasTerrenoSection.module.css`
  - `src/lib/validations/__tests__/prioridad.test.ts` (`13/13` aprobados en `23ms`)
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx`
- **Evidencia de Remediación en Re-Test Final:**
  - `FamiliasTerrenoSection.test.tsx` ampliado a `5` pruebas en verde.
  - `FamiliasTerrenoSection.module.css` utiliza exclusivamente tokens institucionales (`OK: sin tokens invalidos`).
  - `npm run lint` finaliza con `0` errores y `0` advertencias (`LINT_EXIT=0`).

---

### BUG-H31-PWA-07 — Inconsistencias y ubicación incorrecta en el manual de usuario `H39-patrulla-enviar-reporte-cerrar.md`
- **Severidad:** Media
- **Estado:** **CORREGIDO (Verificado en Re-Test — `05/12/2026 20:20`)**
- **Archivo auditado:** `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md`
- **Evidencia de Remediación en Re-Test Final:**
  - Las instrucciones de catastro preliminar por familia y contacto condicional se mantienen integradas en `## 4. Instrucciones Paso a Paso` (Paso 4) y en `## 5. Comportamiento sin Conexión`, consistentes con el selector `Estado del terreno` y carga multimedia H43.

---

### BUG-H31-PWA-08 — Tope `max(999)` en esquema raíz `personasElectrodependientes` (`prioridad.ts`) y ausencia de límites/validación preventiva de longitud en campos de contacto (`FamiliasTerrenoSection`)
- **Severidad:** Media
- **Estado:** **CORREGIDO (Verificado en Re-Test Final — `05/12/2026 20:20`)**
- **Archivos auditados:**
  - `src/lib/validations/prioridad.ts` (`contadorElectrodependientesSchema` en líneas 61, 133 y `evaluacionTerrenoBaseSchema` línea 289; `validarCoherenciaFamiliaTerreno` líneas 183–234)
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`maxLength={150}`, `maxLength={50}`, `maxLength={20}` en líneas 358, 387 y 415)
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (`handlePreConfirmar` y mapeo de `contactoNombre`, `contactoTelefono`, `contactoRut` y `totalElectrodependientes > 500`, líneas 336–376)
  - `src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx` (`13/13` aprobados)
  - `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx` (`5/5` aprobados)
- **Evidencia de Remediación en Re-Test Final:**
  - El campo raíz `personasElectrodependientes` de `evaluacionTerrenoBaseSchema` consume `contadorElectrodependientesSchema` (`max(500)`), rechazando sumas multi-familia superiores a `500` antes del envío (`RETEST_BUG_08`: `{"pwaAceptaElectro600Raiz":false,"electro600Msg":"La cantidad de electrodependientes no puede superar 500."}`).
  - `validarCoherenciaFamiliaTerreno` valida `referencia <= 120`, `contactoNombre <= 150`, `contactoTelefono <= 50` y `contactoRut <= 20` (`preConfirmErroresContactoLargo: ["contactoNombre","contactoTelefono","contactoRut"]`), `EvaluacionPrioridadCard.handlePreConfirmar` bloquea la apertura del modal y enfoca `#fam-contacto-*-${fam.id}`, y `FamiliasTerrenoSection.tsx` restringe los inputs HTML con `maxLength={150}`, `maxLength={50}` y `maxLength={20}`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H31-PWA-01 | Integración limpia con `develop`, regeneración OpenAPI (`api-generated.d.ts`) y uso de `apiClient` sin bypass demo | Contrato / Integración / Seguridad | Sistema | Crítica | Rama `feature/h31-asignar-asistente-eventos-manuales` integrada con `develop` y OpenAPI de `sgrai-api` | `git merge-tree`, `git rev-list --left-right --count develop...HEAD`, inspección de `api-generated.d.ts`, `offline.ts` y servicios | Merge sin conflictos, `CrearReporteVerificacionInput.familias` generado, tipos derivados y consumo vía `openapi-fetch` sin bypass `DEV_PATRULLA_TOKEN` | `0` commits detrás de `develop`, `0` conflictos (`0\t10`), `api-generated.d.ts` sincronizado, `offline.ts` derivado de OpenAPI y `0` bypass demo | CORREGIDO | 30/11/2026 13:42 | 05/12/2026 20:20 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-02 | Recálculo de totales consolidados y prioridad sugerida al decrementar contadores de una sola familia (H38) | Funcional / Regresión | Unidad / Componente | Crítica | `EvaluacionPrioridadCard` con `1` familia en estado previo `nucleoFamiliarTotal: 4, cantidadNinos: 2, discapacidad: 1` (`ALTA`) | Decremento en `FamiliasTerrenoSection` a `nucleoFamiliarTotal: 3, cantidadNinos: 1, discapacidad: 0` vía `consolidarEvaluacionFamilias` | Totales globales recalculados estrictamente desde `familias` y prioridad actualizada (`ALTA` → `BAJA`/`MEDIA`) | `RETEST_DECREMENTO` confirma `obtenidoNucleo: 3, obtenidoNinos: 1`; `EvaluacionPrioridadCard.test.tsx` (`13/13`) y `prioridad.test.ts` (`13/13`) aprueban | CORREGIDO | 30/11/2026 13:45 | 05/12/2026 20:20 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-03 | Sincronización reactiva H38 → H39, hidratación post-cierre y filtrado de familia vacía (`nucleoFamiliarTotal: 0`) preservando `personas_afectadas` manual | Funcional / Integración | Componente / Servicio | Alta | Misión `EN_CURSO` con H38 sin integrantes (`fam-1` placeholder vacío) o tarjeta vacía en H39 | Edición manual `personas_afectadas: 7` con tarjeta vacía `fam-1` y `requiere_asistencia_social: false` | PWA identifica placeholder vía `esFamiliaVaciaPlaceholder`, omite `familias` en `reporteVerificacionService` y preserva `personas_afectadas: 7` | `RETEST_BUG_03` confirma `placeholderDetectado: true, pwaPersonasAfectadas: 7, pwaEnviaFamiliasLength: 0`; `EvaluacionReporteCierreCard.test.tsx` (`10/10`) y `reporteVerificacionService.test.ts` (`6/6`) aprueban | CORREGIDO | 30/11/2026 13:43 | 05/12/2026 20:20 | fix(pwa): resolver observaciones residuales QA de HU-31 (BUG-H31-PWA-03, BUG-H31-PWA-08) |
| BUG-H31-PWA-04 | Validación previa de RUT preliminar en H38 y paridad estricta de RUT y límites por familia (`500`) entre PWA y `sgrai-api` | Funcional / Contrato / Offline | Componente / Unidad | Alta | `EvaluacionPrioridadCard` abierto y esquemas `prioridad.ts` / `rut.ts` frente a `familia-afectada.schema.ts` | `contactoRut: "12.345.678-0"` en UI; `"RUT: 12.345.678-5"`, `"12.345.678-5"` y `personasElectrodependientes: 501` | H38 bloquea modal y enfoca input; PWA rechaza prefijos basura, normaliza RUT válido (`12345678-5`) y bloquea `> 500` electrodependientes | `RETEST_RUT_Y_LIMITES` confirma rechazo de basura, normalización `12345678-5` y rechazo de `501`; `rut.test.ts` (`4/4`) y `prioridad.test.ts` (`13/13`) aprueban | CORREGIDO | 30/11/2026 13:45 | 05/12/2026 20:20 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-05 | Piso mínimo de núcleo con `contactoObligatorio`, renderizado de errores demográficos y alerta única enfocada en H39 | Funcional / UX | Componente | Alta | `FamiliasTerrenoSection` con `contactoObligatorio=true` y `EvaluacionReporteCierreCard` con switch FIBE activo | Decremento bajo `1`; `2` familias con `nucleo: 0` al activar FIBE; errores `cantidadNinos`/discapacidad/electrodependientes; contacto vacío | Piso `1` bajo FIBE, corrección multi-familia, renderizado completo de errores demográficos y alerta única con focus | `FamiliasTerrenoSection.test.tsx` (`5/5`) y `EvaluacionReporteCierreCard.test.tsx` (`10/10`) verifican piso `1`, corrección multi-familia, alertas demográficas y alerta única | CORREGIDO | 30/11/2026 13:43 | 05/12/2026 20:20 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-06 | Cobertura de pruebas de `FamiliasTerrenoSection`, tokens CSS institucionales y cero warnings ESLint | Calidad / Estática / UI | Componente / Sistema | Media | Rama actualizada con suite nueva, CSS Module corregido y `npm run lint` | Existencia y ejecución de `FamiliasTerrenoSection.test.tsx`, grep de tokens CSS y `npm run lint` | Suite unitaria en verde, uso exclusivo de `--border-color-neutral` / `--color-warning` y `0` warnings en ESLint | `FamiliasTerrenoSection.test.tsx` aprueba `5/5` (`536ms`); `0` tokens CSS inválidos; `npm run lint` finaliza con `0` errores y `0` advertencias | CORREGIDO | 30/11/2026 13:41 | 05/12/2026 20:20 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-07 | Consistencia operativa y estructural del manual `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` | Documentación | Sistema | Media | Manual H39 actualizado frente a UI actual tras integrar `develop` | Revisión de secciones `4`, `5` y `6` de `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` | Catastro preliminar y contacto condicional ubicados en Paso 4 y sección offline; coherencia total con `estado_terreno` y `CargaEvidenciaCard` | Documentación mantenida en Paso 4 (líneas 50–56) y Validación Local Previa (línea 67), alineada con `Select` de `Estado del terreno` y carga multimedia H43 | CORREGIDO | 30/11/2026 13:40 | 05/12/2026 20:20 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-08 | Homologación raíz de `personasElectrodependientes <= 500` en `prioridad.ts`, validación de longitud y tope `maxLength` en contactos de `FamiliasTerrenoSection` | Funcional / Contrato | Unidad / Componente | Media | `asignarPrioridadSchema` con `2` familias (`300 + 300 = 600` electrodependientes) y contactos sobre `150`/`50`/`20` chars | `personasElectrodependientes: 600` en raíz y `contactoNombre: "A".repeat(155)`, `contactoTelefono: "9".repeat(55)`, `contactoRut: "1".repeat(25)` | PWA aplica `contadorElectrodependientesSchema` (`<= 500`) en raíz, restringe inputs con `maxLength` y valida longitudes antes del modal en H38 | `RETEST_BUG_08` confirma rechazo de `600` en raíz y errores de longitud en los 3 campos de contacto; `EvaluacionPrioridadCard.test.tsx` (`13/13`) y `FamiliasTerrenoSection.test.tsx` (`5/5`) aprueban | CORREGIDO | 02/12/2026 18:36 | 05/12/2026 20:20 | fix(pwa): resolver observaciones residuales QA de HU-31 (BUG-H31-PWA-03, BUG-H31-PWA-08) |
| CP-H31-PWA-01 | Validación Zod aprueba reporte H39 con `requiere_asistencia_social=true`, familia coherente y contacto preliminar válido | Funcional / Unidad | Unidad | Crítica | Esquema `crearReporteVerificacionSchema` importado | `dictamen: "REQUIERE_CUADRILLA"`, `requiere_asistencia_social: true`, `familias: [{ nucleoFamiliarTotal: 4, cantidadNinos: 1, contactoNombre: "Ana Veas", contactoTelefono: "+56912345678" }]` | `safeParse` retorna `success: true` conservando `familias` y datos de contacto preliminares | Prueba aprobada en `reporteVerificacion.test.ts` (`7/7` en `22ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-02 | Validación Zod rechaza reporte H39 con `requiere_asistencia_social=true` sin familias o sin contacto preliminar por familia | Funcional / Negativa | Unidad | Crítica | Esquema `crearReporteVerificacionSchema` importado | Caso A: `requiere_asistencia_social: true, familias: []`; Caso B: `familias` sin `contactoNombre` ni `contactoTelefono` | `safeParse` retorna `success: false` exigiendo al menos una familia y contacto preliminar (`nombre >= 2`, `teléfono >= 7`) | Prueba aprobada en `reporteVerificacion.test.ts` (`7/7` en `22ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-03 | Validación Zod de coherencia demográfica en `familiaAfectadaSchema` para subgrupos vulnerables | Funcional / Negativa | Unidad | Alta | Esquema `familiaAfectadaSchema` importado | `nucleoFamiliarTotal: 3` con `cantidadNinos: 2 + cantidadAdultosMayores: 2`, `personasDiscapacitadas: 4` o `personasElectrodependientes: 4` (`mascotasAfectadas: 5`) | Rechaza cada exceso demográfico respecto de `nucleoFamiliarTotal` y permite mascotas independientes | Prueba aprobada en `prioridad.test.ts` (`13/13` en `23ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-04 | Flujo UI completo de cierre H39 con switch FIBE activo, ingreso de contacto preliminar, modal con resumen familiar y envío | Funcional / UI / Integración | Componente | Crítica | `EvaluacionReporteCierreCard` montado con misión `EN_CURSO` y reporte H38 previo | Switch `Requiere Asistencia Social` activado, `contactoNombre: "María Pérez"`, `contactoTelefono: "+56912345678"`, confirmación en `ModalConfirmacionReporteCierre` | Modal despliega confirmación y dispara `enviarReporteVerificacionTerreno` con `requiere_asistencia_social: true` y familias declaradas | Prueba aprobada en `EvaluacionReporteCierreCard.test.tsx` (`10/10` en `1433ms`) y `ModalConfirmacionReporteCierre.test.tsx` (`2/2` en `273ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-05 | Envío online `POST /api/misiones/{id}/reporte` con `familias` y contacto preliminar, transición a `COMPLETADA` y liberación de patrulla | Funcional / Servicio | Servicio | Crítica | `navigator.onLine = true` y mock `apiClient.POST` `201 Created` | Payload con `dictamen: "REQUIERE_CUADRILLA"`, `requiere_asistencia_social: true` y `familias[0]` con contacto preliminar | Servicio retorna `ok: true, offline: false`, actualiza misión a `COMPLETADA`, `estadoPatrulla: "DISPONIBLE"` y persiste en IndexedDB | Prueba aprobada en `reporteVerificacionService.test.ts` (`6/6` en `40ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-06 | Encolamiento offline (`outbox`) de reporte de cierre `ENVIAR_REPORTE` y manejo de errores RBAC `403` y conflicto `409` | Resiliencia / Seguridad | Servicio | Alta | Pruebas con `navigator.onLine = false`, HTTP `403` y HTTP `409` | `dictamen: "NO_ABORDABLE"` offline; respuestas simuladas `403 Forbidden` (`reportes:crear`) y `409 Conflict` | Encola acción `ENVIAR_REPORTE` con `sincronizacionPendiente: true` offline; propaga errores descriptivos en `403` y `409` | Pruebas aprobadas en `reporteVerificacionService.test.ts` (`6/6` en `40ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-07 | Hidratación de contactos preliminares (`contactoNombre`, `contactoTelefono`, `contactoRut`) en `prioridadService` con alias camelCase y snake_case | Funcional / Servicio | Servicio | Alta | Reporte remoto en `mision.datosAdicionales.reportesTerreno` con `detallesEvaluacion.familias` | Lectura en `obtenerReportesPrioridadMision` con campos `contactoNombre`/`contacto_nombre`, `contactoTelefono`/`contacto_telefono` y `contactoRut`/`contacto_rut` | Mapea y preserva los contactos preliminares por familia sin pérdida de datos al leer reportes previos | Prueba aprobada en `prioridadService.test.ts` (`8/8` en `32ms`) | APROBADO | 30/11/2026 13:44 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-08 | Integración en página de detalle de patrulla (`/patrulla/misiones/[id]`) para flujos H38 y H39 | Integración | Página | Alta | `PatrullaMisionDetailPage` con tipología/prioridad completadas | Ejecución de suites `PatrullaPrioridad.test.tsx` y `PatrullaReporteCierre.test.tsx` | Paso 2 actualiza badge de prioridad y Paso 3 abre automáticamente, envía reporte y redirige a `/patrulla/misiones` | Pruebas aprobadas (`PatrullaPrioridad`: `4/4` en `1206ms`; `PatrullaReporteCierre`: `3/3` en `1045ms`) | APROBADO | 30/11/2026 13:44 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-09 | Compatibilidad `PageProps` con `params: Promise<{ id: string }>` en vista de detalle de cuadrilla (Next.js 16) | Compilación / Regresión | Página | Media | Vista `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` y `CuadrillaDetailPage.test.tsx` | `npx tsc --noEmit`, `npm run build` y `CuadrillaDetailPage.test.tsx` | Compilación Next.js 16 sin errores de contrato `PageProps` y pruebas de rechazo/evidencia/cierre de cuadrilla en verde | `tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`) y `CuadrillaDetailPage.test.tsx` (`11/11` en `1061ms`) | APROBADO | 30/11/2026 13:43 | 05/12/2026 20:20 | fix(cuadrilla): alinear tipado Promise de PageProps con Next.js 16 |
| CP-H31-PWA-10 | Aislamiento estricto de roles en `sgrai-pwa` (ausencia de vistas de Encargado / `/gestion/asistente-social`) | Seguridad / Arquitectura | Sistema | Crítica | Revisión de rutas en `src/app/` y archivos modificados en la rama | Inspección de árbol `src/app/` y rutas publicadas en `npm run build` | Cero rutas, vistas o servicios exclusivos del rol `ENCARGADO` (`/gestion/asistente-social`) dentro de `sgrai-pwa` | Verificado en rutas compiladas: `/`, `/login`, `/perfil`, `/patrulla/misiones`, `/patrulla/misiones/[id]`, `/cuadrilla/misiones`, `/cuadrilla/misiones/[id]` | APROBADO | 30/11/2026 13:41 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-11 | Ergonomía táctil de terreno (`>= 48px`), Flat UI (`border-radius: 0`), tipografía local Noto Sans y cero emojis en UI | Diseño Institucional / UX | Componente | Alta | Componentes y hojas CSS modificados/creados en `src/` | Inspección de `FamiliasTerrenoSection.module.css`, grep `next/font/google` y escaneo Unicode `\p{Extended_Pictographic}` sobre `src/` | Todos los controles interactivos con `min-height: 48px`, esquinas rectas `0px`, iconografía `lucide-react`, sin `next/font/google` y `0` emojis | Verificado: `0` emojis en `src/`, `OK: sin Google Fonts`, `border-radius: 0`, `min-height: 48px` y tokens válidos (`OK: sin tokens invalidos`) | APROBADO | 30/11/2026 13:41 | 05/12/2026 20:20 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-12 | Regresión integral de suite automatizada completa (`npm test`) y empaquetado productivo (`npm run build`) | Regresión / Build | Sistema | Crítica | Dependencias instaladas en workspace limpio sin modificaciones locales | Ejecución de `npm test` y `npm run build` | `100 %` de archivos de prueba aprobados y compilación Webpack + TypeScript exitosa | `73` test files / `449` tests aprobados (`14.30s`); `npm run build` completado (`exit 0`, `8/8` páginas estáticas) | APROBADO | 30/11/2026 13:41 | 05/12/2026 20:20 | fix(pwa): resolver observaciones residuales QA de HU-31 (BUG-H31-PWA-03, BUG-H31-PWA-08) |

---

## 4. Bloque TSV

````tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H31-PWA-01	Integración limpia con develop, regeneración OpenAPI (api-generated.d.ts) y uso de apiClient sin bypass demo	Contrato / Integración / Seguridad	Sistema	Crítica	Rama feature/h31-asignar-asistente-eventos-manuales integrada con develop y OpenAPI de sgrai-api	git merge-tree, git rev-list --left-right --count develop...HEAD, inspección de api-generated.d.ts, offline.ts y servicios	Merge sin conflictos, CrearReporteVerificacionInput.familias generado, tipos derivados y consumo vía openapi-fetch sin bypass DEV_PATRULLA_TOKEN	0 commits detrás de develop, 0 conflictos (0/10), api-generated.d.ts sincronizado, offline.ts derivado de OpenAPI y 0 bypass demo	CORREGIDO	30/11/2026 13:42	05/12/2026 20:20	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-02	Recálculo de totales consolidados y prioridad sugerida al decrementar contadores de una sola familia (H38)	Funcional / Regresión	Unidad / Componente	Crítica	EvaluacionPrioridadCard con 1 familia en estado previo nucleoFamiliarTotal: 4, cantidadNinos: 2, discapacidad: 1 (ALTA)	Decremento en FamiliasTerrenoSection a nucleoFamiliarTotal: 3, cantidadNinos: 1, discapacidad: 0 vía consolidarEvaluacionFamilias	Totales globales recalculados estrictamente desde familias y prioridad actualizada (ALTA -> BAJA/MEDIA)	RETEST_DECREMENTO confirma obtenidoNucleo: 3, obtenidoNinos: 1; EvaluacionPrioridadCard.test.tsx (13/13) y prioridad.test.ts (13/13) aprueban	CORREGIDO	30/11/2026 13:45	05/12/2026 20:20	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-03	Sincronización reactiva H38 -> H39, hidratación post-cierre y filtrado de familia vacía (nucleoFamiliarTotal: 0) preservando personas_afectadas manual	Funcional / Integración	Componente / Servicio	Alta	Misión EN_CURSO con H38 sin integrantes (fam-1 placeholder vacío) o tarjeta vacía en H39	Edición manual personas_afectadas: 7 con tarjeta vacía fam-1 y requiere_asistencia_social: false	PWA identifica placeholder vía esFamiliaVaciaPlaceholder, omite familias en reporteVerificacionService y preserva personas_afectadas: 7	RETEST_BUG_03 confirma placeholderDetectado: true, pwaPersonasAfectadas: 7, pwaEnviaFamiliasLength: 0; EvaluacionReporteCierreCard.test.tsx (10/10) y reporteVerificacionService.test.ts (6/6) aprueban	CORREGIDO	30/11/2026 13:43	05/12/2026 20:20	fix(pwa): resolver observaciones residuales QA de HU-31 (BUG-H31-PWA-03, BUG-H31-PWA-08)
BUG-H31-PWA-04	Validación previa de RUT preliminar en H38 y paridad estricta de RUT y límites por familia (500) entre PWA y sgrai-api	Funcional / Contrato / Offline	Componente / Unidad	Alta	EvaluacionPrioridadCard abierto y esquemas prioridad.ts / rut.ts frente a familia-afectada.schema.ts	contactoRut: 12.345.678-0 en UI; RUT: 12.345.678-5, 12.345.678-5 y personasElectrodependientes: 501	H38 bloquea modal y enfoca input; PWA rechaza prefijos basura, normaliza RUT válido (12345678-5) y bloquea > 500 electrodependientes	RETEST_RUT_Y_LIMITES confirma rechazo de basura, normalización 12345678-5 y rechazo de 501; rut.test.ts (4/4) y prioridad.test.ts (13/13) aprueban	CORREGIDO	30/11/2026 13:45	05/12/2026 20:20	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-05	Piso mínimo de núcleo con contactoObligatorio, renderizado de errores demográficos y alerta única enfocada en H39	Funcional / UX	Componente	Alta	FamiliasTerrenoSection con contactoObligatorio=true y EvaluacionReporteCierreCard con switch FIBE activo	Decremento bajo 1; 2 familias con nucleo: 0 al activar FIBE; errores cantidadNinos/discapacidad/electrodependientes; contacto vacío	Piso 1 bajo FIBE, corrección multi-familia, renderizado completo de errores demográficos y alerta única con focus	FamiliasTerrenoSection.test.tsx (5/5) y EvaluacionReporteCierreCard.test.tsx (10/10) verifican piso 1, corrección multi-familia, alertas demográficas y alerta única	CORREGIDO	30/11/2026 13:43	05/12/2026 20:20	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-06	Cobertura de pruebas de FamiliasTerrenoSection, tokens CSS institucionales y cero warnings ESLint	Calidad / Estática / UI	Componente / Sistema	Media	Rama actualizada con suite nueva, CSS Module corregido y npm run lint	Existencia y ejecución de FamiliasTerrenoSection.test.tsx, grep de tokens CSS y npm run lint	Suite unitaria en verde, uso exclusivo de --border-color-neutral / --color-warning y 0 warnings en ESLint	FamiliasTerrenoSection.test.tsx aprueba 5/5 (536ms); 0 tokens CSS inválidos; npm run lint finaliza con 0 errores y 0 advertencias	CORREGIDO	30/11/2026 13:41	05/12/2026 20:20	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-07	Consistencia operativa y estructural del manual docs/manuals/H39-patrulla-enviar-reporte-cerrar.md	Documentación	Sistema	Media	Manual H39 actualizado frente a UI actual tras integrar develop	Revisión de secciones 4, 5 y 6 de docs/manuals/H39-patrulla-enviar-reporte-cerrar.md	Catastro preliminar y contacto condicional ubicados en Paso 4 y sección offline; coherencia total con estado_terreno y CargaEvidenciaCard	Documentación mantenida en Paso 4 (líneas 50-56) y Validación Local Previa (línea 67), alineada con Select de Estado del terreno y carga multimedia H43	CORREGIDO	30/11/2026 13:40	05/12/2026 20:20	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-08	Homologación raíz de personasElectrodependientes <= 500 en prioridad.ts, validación de longitud y tope maxLength en contactos de FamiliasTerrenoSection	Funcional / Contrato	Unidad / Componente	Media	asignarPrioridadSchema con 2 familias (300 + 300 = 600 electrodependientes) y contactos sobre 150/50/20 chars	personasElectrodependientes: 600 en raíz y contactoNombre 155 chars, contactoTelefono 55 chars, contactoRut 25 chars	PWA aplica contadorElectrodependientesSchema (<= 500) en raíz, restringe inputs con maxLength y valida longitudes antes del modal en H38	RETEST_BUG_08 confirma rechazo de 600 en raíz y errores de longitud en los 3 campos de contacto; EvaluacionPrioridadCard.test.tsx (13/13) y FamiliasTerrenoSection.test.tsx (5/5) aprueban	CORREGIDO	02/12/2026 18:36	05/12/2026 20:20	fix(pwa): resolver observaciones residuales QA de HU-31 (BUG-H31-PWA-03, BUG-H31-PWA-08)
CP-H31-PWA-01	Validación Zod aprueba reporte H39 con requiere_asistencia_social=true, familia coherente y contacto preliminar válido	Funcional / Unidad	Unidad	Crítica	Esquema crearReporteVerificacionSchema importado	dictamen: REQUIERE_CUADRILLA, requiere_asistencia_social: true, familias con nucleoFamiliarTotal: 4, cantidadNinos: 1, contactoNombre: Ana Veas, contactoTelefono: +56912345678	safeParse retorna success: true conservando familias y datos de contacto preliminares	Prueba aprobada en reporteVerificacion.test.ts (7/7 en 22ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-02	Validación Zod rechaza reporte H39 con requiere_asistencia_social=true sin familias o sin contacto preliminar por familia	Funcional / Negativa	Unidad	Crítica	Esquema crearReporteVerificacionSchema importado	Caso A: requiere_asistencia_social: true, familias: []; Caso B: familias sin contactoNombre ni contactoTelefono	safeParse retorna success: false exigiendo al menos una familia y contacto preliminar (nombre >= 2, teléfono >= 7)	Prueba aprobada en reporteVerificacion.test.ts (7/7 en 22ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-03	Validación Zod de coherencia demográfica en familiaAfectadaSchema para subgrupos vulnerables	Funcional / Negativa	Unidad	Alta	Esquema familiaAfectadaSchema importado	nucleoFamiliarTotal: 3 con cantidadNinos: 2 + cantidadAdultosMayores: 2, personasDiscapacitadas: 4 o personasElectrodependientes: 4 (mascotasAfectadas: 5)	Rechaza cada exceso demográfico respecto de nucleoFamiliarTotal y permite mascotas independientes	Prueba aprobada en prioridad.test.ts (13/13 en 23ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-04	Flujo UI completo de cierre H39 con switch FIBE activo, ingreso de contacto preliminar, modal con resumen familiar y envío	Funcional / UI / Integración	Componente	Crítica	EvaluacionReporteCierreCard montado con misión EN_CURSO y reporte H38 previo	Switch Requiere Asistencia Social activado, contactoNombre: María Pérez, contactoTelefono: +56912345678, confirmación en ModalConfirmacionReporteCierre	Modal despliega confirmación y dispara enviarReporteVerificacionTerreno con requiere_asistencia_social: true y familias declaradas	Prueba aprobada en EvaluacionReporteCierreCard.test.tsx (10/10 en 1433ms) y ModalConfirmacionReporteCierre.test.tsx (2/2 en 273ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-05	Envío online POST /api/misiones/{id}/reporte con familias y contacto preliminar, transición a COMPLETADA y liberación de patrulla	Funcional / Servicio	Servicio	Crítica	navigator.onLine = true y mock apiClient.POST 201 Created	Payload con dictamen: REQUIERE_CUADRILLA, requiere_asistencia_social: true y familias[0] con contacto preliminar	Servicio retorna ok: true, offline: false, actualiza misión a COMPLETADA, estadoPatrulla: DISPONIBLE y persiste en IndexedDB	Prueba aprobada en reporteVerificacionService.test.ts (6/6 en 40ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-06	Encolamiento offline (outbox) de reporte de cierre ENVIAR_REPORTE y manejo de errores RBAC 403 y conflicto 409	Resiliencia / Seguridad	Servicio	Alta	Pruebas con navigator.onLine = false, HTTP 403 y HTTP 409	dictamen: NO_ABORDABLE offline; respuestas simuladas 403 Forbidden (reportes:crear) y 409 Conflict	Encola acción ENVIAR_REPORTE con sincronizacionPendiente: true offline; propaga errores descriptivos en 403 y 409	Pruebas aprobadas en reporteVerificacionService.test.ts (6/6 en 40ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-07	Hidratación de contactos preliminares (contactoNombre, contactoTelefono, contactoRut) en prioridadService con alias camelCase y snake_case	Funcional / Servicio	Servicio	Alta	Reporte remoto en mision.datosAdicionales.reportesTerreno con detallesEvaluacion.familias	Lectura en obtenerReportesPrioridadMision con campos contactoNombre/contacto_nombre, contactoTelefono/contacto_telefono y contactoRut/contacto_rut	Mapea y preserva los contactos preliminares por familia sin pérdida de datos al leer reportes previos	Prueba aprobada en prioridadService.test.ts (8/8 en 32ms)	APROBADO	30/11/2026 13:44	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-08	Integración en página de detalle de patrulla (/patrulla/misiones/[id]) para flujos H38 y H39	Integración	Página	Alta	PatrullaMisionDetailPage con tipología/prioridad completadas	Ejecución de suites PatrullaPrioridad.test.tsx y PatrullaReporteCierre.test.tsx	Paso 2 actualiza badge de prioridad y Paso 3 abre automáticamente, envía reporte y redirige a /patrulla/misiones	Pruebas aprobadas (PatrullaPrioridad: 4/4 en 1206ms; PatrullaReporteCierre: 3/3 en 1045ms)	APROBADO	30/11/2026 13:44	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-09	Compatibilidad PageProps con params: Promise<{ id: string }> en vista de detalle de cuadrilla (Next.js 16)	Compilación / Regresión	Página	Media	Vista src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx y CuadrillaDetailPage.test.tsx	npx tsc --noEmit, npm run build y CuadrillaDetailPage.test.tsx	Compilación Next.js 16 sin errores de contrato PageProps y pruebas de rechazo/evidencia/cierre de cuadrilla en verde	tsc --noEmit (exit 0), npm run build (exit 0) y CuadrillaDetailPage.test.tsx (11/11 en 1061ms)	APROBADO	30/11/2026 13:43	05/12/2026 20:20	fix(cuadrilla): alinear tipado Promise de PageProps con Next.js 16
CP-H31-PWA-10	Aislamiento estricto de roles en sgrai-pwa (ausencia de vistas de Encargado / /gestion/asistente-social)	Seguridad / Arquitectura	Sistema	Crítica	Revisión de rutas en src/app/ y archivos compilados en build	Inspección de rutas generadas por npm run build y árbol src/app/	Cero rutas, vistas o servicios exclusivos del rol ENCARGADO (/gestion/asistente-social) dentro de sgrai-pwa	Verificado en rutas compiladas: /, /login, /perfil, /patrulla/misiones, /patrulla/misiones/[id], /cuadrilla/misiones, /cuadrilla/misiones/[id]	APROBADO	30/11/2026 13:41	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-11	Ergonomía táctil de terreno (>= 48px), Flat UI (border-radius: 0), tipografía local Noto Sans y cero emojis en UI	Diseño Institucional / UX	Componente	Alta	Componentes y hojas CSS modificados/creados en src/	Inspección de FamiliasTerrenoSection.module.css, grep next/font/google y escaneo Unicode sobre src/	Todos los controles interactivos con min-height: 48px, esquinas rectas 0px, iconografía lucide-react, sin next/font/google y 0 emojis	Verificado: 0 emojis en src/, OK: sin Google Fonts, border-radius: 0, min-height: 48px y tokens válidos (OK: sin tokens invalidos)	APROBADO	30/11/2026 13:41	05/12/2026 20:20	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-12	Regresión integral de suite automatizada completa (npm test) y empaquetado productivo (npm run build)	Regresión / Build	Sistema	Crítica	Dependencias instaladas en workspace limpio sin modificaciones locales	Ejecución de npm test y npm run build	100 % de archivos de prueba aprobados y compilación Webpack + TypeScript exitosa	73 test files / 449 tests aprobados (14.30s); npm run build completado (exit 0, 8/8 páginas estáticas)	APROBADO	30/11/2026 13:41	05/12/2026 20:20	fix(pwa): resolver observaciones residuales QA de HU-31 (BUG-H31-PWA-03, BUG-H31-PWA-08)
````

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola (Re-Test Final `05/12/2026`)

### 5.1. Verificación de Integración y Conflictos contra `develop` (`BUG-H31-PWA-01`)

```bash
git rev-list --left-right --count develop...HEAD
git merge-tree $(git merge-base develop HEAD) develop HEAD | grep -E "^(changed in both|<<<<<<<|=======|>>>>>>>)" || echo "OK: 0 conflicts with develop"
```

**Evidencia Obtenida:**
```text
0	10
OK: 0 conflicts with develop
```

### 5.2. Verificación Determinista en Tiempo de Ejecución de Esquemas y Fixes (`BUG-H31-PWA-02`, `BUG-H31-PWA-03`, `BUG-H31-PWA-04`, `BUG-H31-PWA-08`)

```bash
node -e '
const path = require("path");
const esbuild = require("esbuild");

const aliasPlugin = {
  name: "at-alias",
  setup(build) {
    build.onResolve({ filter: /^@\// }, (args) => {
      const sub = args.path.slice(2);
      return { path: require.resolve(path.join(process.cwd(), "src", sub)) };
    });
  },
};

async function loadTs(entry) {
  const res = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
    external: ["zod"],
    plugins: [aliasPlugin],
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", res.outputFiles[0].text);
  fn(mod.exports, (id) => require(id), mod, entry, path.dirname(entry));
  return mod.exports;
}

(async () => {
  const p = await loadTs(path.join(process.cwd(), "src/lib/validations/prioridad.ts"));
  const r = await loadTs(path.join(process.cwd(), "src/lib/validations/reporteVerificacion.ts"));
  const {
    consolidarEvaluacionFamilias,
    calcularPrioridadSugerida,
    familiaAfectadaSchema,
    asignarPrioridadSchema,
    validarCoherenciaFamiliaTerreno,
    esFamiliaVaciaPlaceholder,
    VALORES_INICIALES_EVALUACION_PRIORIDAD,
  } = p;

  const baseFam = VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0];
  const famDec = { ...baseFam, nucleoFamiliarTotal: 3, cantidadNinos: 1, personasDiscapacitadas: 0 };
  const consolidado = consolidarEvaluacionFamilias({ ...VALORES_INICIALES_EVALUACION_PRIORIDAD, viviendasAfectadas: 1, familias: [famDec] });
  console.log("RETEST_DECREMENTO:", JSON.stringify({
    obtenidoNucleo: consolidado.nucleoFamiliarTotal,
    obtenidoNinos: consolidado.cantidadNinos,
    prioridadObtenida: calcularPrioridadSugerida({ ...VALORES_INICIALES_EVALUACION_PRIORIDAD, ...consolidado, viviendasAfectadas: 1, familias: [famDec] }).prioridadSugerida,
  }));

  const resBasura = familiaAfectadaSchema.safeParse({ ...baseFam, nucleoFamiliarTotal: 2, contactoNombre: "Ana Veas", contactoTelefono: "+56912345678", contactoRut: "RUT: 12.345.678-5" });
  const resValido = familiaAfectadaSchema.safeParse({ ...baseFam, nucleoFamiliarTotal: 2, contactoNombre: "Ana Veas", contactoTelefono: "+56912345678", contactoRut: "12.345.678-5" });
  const resElectro501 = familiaAfectadaSchema.safeParse({ ...baseFam, nucleoFamiliarTotal: 600, personasElectrodependientes: 501 });
  console.log("RETEST_RUT_Y_LIMITES:", JSON.stringify({
    basuraAceptada: resBasura.success,
    rutNormalizado: resValido.success ? resValido.data.contactoRut : null,
    electro501Aceptado: resElectro501.success,
  }));

  const fam1 = { ...baseFam, id: "f1", nucleoFamiliarTotal: 300, personasElectrodependientes: 300 };
  const fam2 = { ...baseFam, id: "f2", nucleoFamiliarTotal: 300, personasElectrodependientes: 300 };
  const resElectro600 = asignarPrioridadSchema.safeParse({
    ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
    familias: [fam1, fam2],
    nucleoFamiliarTotal: 600,
    personasElectrodependientes: 600,
    viviendasAfectadas: 2,
    prioridad: "CRITICA",
    prioridadSugerida: "CRITICA",
  });
  const famNombreLargo = { ...fam1, nucleoFamiliarTotal: 2, personasElectrodependientes: 0, contactoNombre: "A".repeat(155), contactoTelefono: "9".repeat(55), contactoRut: "1".repeat(25) };
  console.log("RETEST_BUG_08:", JSON.stringify({
    pwaAceptaElectro600Raiz: resElectro600.success,
    electro600Msg: resElectro600.success ? null : resElectro600.error.issues[0].message,
    preConfirmErroresContactoLargo: Object.keys(validarCoherenciaFamiliaTerreno(famNombreLargo, false)),
  }));

  const placeholder = { ...baseFam, id: "fam-1" };
  const familiasConDatos = [placeholder].filter((f) => !esFamiliaVaciaPlaceholder(f));
  const parsedNoSocial = r.crearReporteVerificacionSchema.safeParse({
    dictamen: "REQUIERE_CUADRILLA",
    resumen_tecnico: "Anegamiento en calzada principal con corte temporal.",
    estado_terreno: "CRITICO",
    personas_afectadas: 7,
    requiere_asistencia_social: false,
    familias: familiasConDatos,
  });
  console.log("RETEST_BUG_03:", JSON.stringify({
    placeholderDetectado: esFamiliaVaciaPlaceholder(placeholder),
    familiasEfectivasSinSocial: familiasConDatos.length,
    pwaValidadoOk: parsedNoSocial.success,
    pwaPersonasAfectadas: parsedNoSocial.success ? parsedNoSocial.data.personas_afectadas : null,
    pwaEnviaFamiliasLength: parsedNoSocial.success ? parsedNoSocial.data.familias.length : null,
  }));
})();
'
```

**Evidencia Obtenida:**
```text
RETEST_DECREMENTO: {"obtenidoNucleo":3,"obtenidoNinos":1,"prioridadObtenida":"BAJA"}
RETEST_RUT_Y_LIMITES: {"basuraAceptada":false,"rutNormalizado":"12345678-5","electro501Aceptado":false}
RETEST_BUG_08: {"pwaAceptaElectro600Raiz":false,"electro600Msg":"La cantidad de electrodependientes no puede superar 500.","preConfirmErroresContactoLargo":["contactoNombre","contactoTelefono","contactoRut"]}
RETEST_BUG_03: {"placeholderDetectado":true,"familiasEfectivasSinSocial":0,"pwaValidadoOk":true,"pwaPersonasAfectadas":7,"pwaEnviaFamiliasLength":0}
```

### 5.3. Ejecución de Suites Automatizadas Dirigidas (Vitest)

```bash
npx vitest run \
  src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx \
  src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx \
  src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx \
  src/components/misiones/__tests__/ModalConfirmacionReporteCierre.test.tsx \
  src/lib/validations/rut.test.ts \
  src/lib/validations/__tests__/prioridad.test.ts \
  src/lib/validations/__tests__/reporteVerificacion.test.ts \
  src/services/__tests__/prioridadService.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  src/app/'(terreno)'/patrulla/misiones/'[id]'/__tests__/PatrullaPrioridad.test.tsx \
  src/app/'(terreno)'/patrulla/misiones/'[id]'/__tests__/PatrullaReporteCierre.test.tsx \
  src/app/'(terreno)'/cuadrilla/misiones/'[id]'/__tests__/CuadrillaDetailPage.test.tsx
```

**Evidencia Obtenida:**
```text
 ✓ src/lib/validations/rut.test.ts (4 tests) 7ms
 ✓ src/lib/validations/__tests__/reporteVerificacion.test.ts (7 tests) 22ms
 ✓ src/lib/validations/__tests__/prioridad.test.ts (13 tests) 23ms
 ✓ src/services/__tests__/prioridadService.test.ts (8 tests) 32ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (6 tests) 40ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionReporteCierre.test.tsx (2 tests) 273ms
 ✓ src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx (5 tests) 536ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx (3 tests) 1045ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (11 tests) 1061ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaPrioridad.test.tsx (4 tests) 1206ms
 ✓ src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx (10 tests) 1433ms
 ✓ src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx (13 tests) 1639ms

 Test Files  12 passed (12)
      Tests  86 passed (86)
   Duration  4.74s
VITEST_TARGETED_EXIT=0
```

### 5.4. Ejecución de Suite Completa, Linter, Tipos y Build de Producción

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

**Evidencia Obtenida:**
```text
# npm test
 Test Files  73 passed (73)
      Tests  449 passed (449)
   Duration  14.30s
TEST_EXIT=0

# npx tsc --noEmit
TSC_EXIT=0

# npm run lint
LINT_EXIT=0

# npm run build
▲ Next.js 16.3.4 (webpack)
✓ Compiled successfully in 4.2s
✓ Finished TypeScript in 3.7s
✓ Collecting page data using 11 workers in 383ms
✓ Generating static pages using 11 workers (8/8) in 551ms
✓ Collecting build traces in 8.8s
✓ Finalizing page optimization in 8.8s

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /cuadrilla/misiones
├ ƒ /cuadrilla/misiones/[id]
├ ○ /login
├ ○ /manifest.webmanifest
├ ○ /patrulla/misiones
├ ƒ /patrulla/misiones/[id]
└ ○ /perfil

BUILD_EXIT=0
```

### 5.5. Verificación Estática de Tokens CSS, Ausencia de Emojis, Fuentes y Bypass Demo

```bash
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
grep -rn "color-border\|#e65100\|#d1d5db" src/components/misiones/FamiliasTerrenoSection.module.css || echo "OK: sin tokens invalidos"
grep -rn "DEV_PATRULLA_TOKEN\|esModoDemoLocal" src/services/ || echo "OK: sin bypass demo en services"
```

**Evidencia Obtenida:**
```text
OK: sin Google Fonts
OK: sin tokens invalidos
OK: sin bypass demo en services
Total emojis: 0
No any added
```

### 5.6. Verificación de Entorno HTTP Local y Comandos cURL Reproducibles

Durante el ciclo de Re-Test Final se comprobó el estado de los servidores locales `sgrai-api` (`4001`) y `sgrai-pwa` (`3002`):

```bash
curl -sS -m 2 -o /dev/null -w "API_4001_HTTP=%{http_code}\n" http://localhost:4001/openapi.json
curl -sS -m 2 -o /dev/null -w "PWA_3002_HTTP=%{http_code}\n" http://localhost:3002/
```

**Evidencia Obtenida:**
```text
API_4001_HTTP=000
PWA_3002_HTTP=000
```

Con `sgrai-api` activo en `localhost:4001`, ejecutar la validación HTTP extremo a extremo:

1. **Cierre H39 con derivación social y contacto preliminar por familia (caso feliz `201 Created`):**
```bash
curl -i -X POST "http://localhost:4001/api/misiones/<MISION_ID>/reporte" \
  -H "Authorization: Bearer <TOKEN_PATRULLA>" \
  -H "Content-Type: application/json" \
  -d '{
    "dictamen": "REQUIERE_CUADRILLA",
    "resumen_tecnico": "Anegamiento severo en pasaje con dos viviendas comprometidas y derivación social.",
    "estado_terreno": "CRITICO",
    "personas_afectadas": 4,
    "requiere_asistencia_social": true,
    "familias": [
      {
        "id": "fam-1",
        "referencia": "Casa 14",
        "nucleoFamiliarTotal": 4,
        "cantidadNinos": 1,
        "cantidadAdultosMayores": 1,
        "personasDiscapacitadas": 0,
        "personasElectrodependientes": 0,
        "mascotasAfectadas": 1,
        "nivelCompromisoVivienda": "MODERADO",
        "contactoNombre": "Ana Veas",
        "contactoTelefono": "+56912345678",
        "contactoRut": "12345678-5"
      }
    ]
  }'
```

2. **Cierre H39 sin requerimiento social y con conteo manual `personas_afectadas: 7` (sin enviar familia vacía placeholder — `201 Created`):**
```bash
curl -i -X POST "http://localhost:4001/api/misiones/<MISION_ID>/reporte" \
  -H "Authorization: Bearer <TOKEN_PATRULLA>" \
  -H "Content-Type: application/json" \
  -d '{
    "dictamen": "REQUIERE_CUADRILLA",
    "resumen_tecnico": "Anegamiento en calzada principal con corte temporal.",
    "estado_terreno": "CRITICO",
    "personas_afectadas": 7,
    "requiere_asistencia_social": false
  }'
```

3. **Rechazo contractual ante `requiere_asistencia_social: true` sin contacto preliminar (`400 Bad Request`):**
```bash
curl -i -X POST "http://localhost:4001/api/misiones/<MISION_ID>/reporte" \
  -H "Authorization: Bearer <TOKEN_PATRULLA>" \
  -H "Content-Type: application/json" \
  -d '{
    "dictamen": "REQUIERE_CUADRILLA",
    "resumen_tecnico": "Anegamiento con requerimiento social sin datos de contacto preliminar.",
    "estado_terreno": "CRITICO",
    "personas_afectadas": 3,
    "requiere_asistencia_social": true,
    "familias": [
      {
        "id": "fam-1",
        "nucleoFamiliarTotal": 3,
        "cantidadNinos": 1,
        "cantidadAdultosMayores": 0,
        "personasDiscapacitadas": 0,
        "personasElectrodependientes": 0,
        "mascotasAfectadas": 0,
        "nivelCompromisoVivienda": "LEVE"
      }
    ]
  }'
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Código CA | Criterio de Aceptación / Requisito Auditado | Repositorio Responsable | Casos / Defectos Asociados en `sgrai-pwa` | Estado en `sgrai-pwa` |
|---|---|---|---|---|
| CA-01 | En `/gestion/asistente-social`, los registros `PENDIENTE` muestran la acción `'Asignar Asistente'` | `sgrai-web` (exclusivo rol `ENCARGADO`) | `CP-H31-PWA-10` | No aplica (aislamiento de rol verificado) |
| CA-02 | Al accionar, se despliega selector modal con profesionales `ASISTENTE_SOCIAL` en estado `disponible` | `sgrai-web` / `sgrai-api` | `CP-H31-PWA-10` | No aplica (aislamiento de rol verificado) |
| CA-03 | Actualización atómica en `evento_asistencia_social`: `asistente_social_id = usuario.id` y transición `PENDIENTE` → `ASIGNADO` | `sgrai-api` | `CP-H31-PWA-10`, `BUG-H31-PWA-01` | Fuera de alcance local (contrato OpenAPI sincronizado) |
| CA-04 | Registro de trazabilidad de asignación (`actualizado_en = CURRENT_TIMESTAMP`) | `sgrai-api` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-05 | Emisión WebSocket `asistencia_social:actualizada` hacia sala `asistente_social` y Centro de Mando | `sgrai-api` / `sgrai-web` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-06 | Actualización inmediata del badge a `ASIGNADO` sin recargar la lista en `/gestion/asistente-social` | `sgrai-web` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-07 | Endpoint `PATCH /api/eventos-atp/asistencia-social/{id}` protegido con permiso RBAC `asistencia_social:crear` | `sgrai-api` | `CP-H31-PWA-10`, `BUG-H31-PWA-01` | Contrato OpenAPI sincronizado en `sgrai-pwa` |
| INT-PWA-01 | Reutilización del catastro preliminar por familia (H38 → H39) con coherencia demográfica, tope `500` y delimitación respecto a FIBE | `sgrai-pwa` | `CP-H31-PWA-03`, `CP-H31-PWA-07`, `BUG-H31-PWA-02`, `BUG-H31-PWA-03`, `BUG-H31-PWA-05`, `BUG-H31-PWA-08` | **Aprobado en Re-Test Final** |
| INT-PWA-02 | Obligatoriedad condicional de familias y contacto preliminar (`nombre`, `teléfono`, `RUT` opcional) al activar asistencia social en H39 y preservación manual al omitir familias vacías | `sgrai-pwa` | `CP-H31-PWA-01`, `CP-H31-PWA-02`, `CP-H31-PWA-04`, `CP-H31-PWA-05`, `BUG-H31-PWA-03`, `BUG-H31-PWA-04`, `BUG-H31-PWA-05`, `BUG-H31-PWA-08` | **Aprobado en Re-Test Final** |
| INT-PWA-03 | Alineación OpenAPI, consumo vía `openapi-fetch`, integración limpia con `develop` y modo Offline-First seguro | `sgrai-pwa` | `CP-H31-PWA-06`, `CP-H31-PWA-09`, `CP-H31-PWA-12`, `BUG-H31-PWA-01`, `BUG-H31-PWA-04` | **Aprobado en Re-Test Final** |
| INT-PWA-04 | Estándar Flat UI, ergonomía táctil (`>= 48px`), tokens CSS institucionales, cobertura de pruebas y manual operativo H39 | `sgrai-pwa` | `CP-H31-PWA-11`, `BUG-H31-PWA-06`, `BUG-H31-PWA-07` | **Aprobado en Re-Test Final** |
