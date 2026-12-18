# Auditoría Técnica y Matriz de Casos de Prueba — HU-[46]: Desglose de Integrantes Sexo/Edad en Terreno para Informe ALFA SENAPRED (`sgrai-pwa`)

**Estándar:** IEEE 829 (Test Plan and Test Results Report)  
**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h46-exportar-reporte-senapred`  
**Historia de Usuario:** HU-[46] — Reporte consolidado de gestión en formato estandarizado Informe Alfa 37G de SENAPRED (Contraparte operativa de captura en terreno)  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `15/12/2026 19:09 -03:00`  
**Fecha y Hora de Re-Test Final:** `15/12/2026 22:24 -03:00`  
**Entorno de Ejecución:** Linux, Node.js v26.15.0, Vitest v3.2.7, React Testing Library v16.3.3, JSDOM v30.0.1, Fake IndexedDB v6.2.6, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript v5, ESLint v9  
**Dictamen de Auditoría:** **APROBADO EN RE-TEST PARA INTEGRACIÓN EN `develop` (`4` defectos subsanados en `CORREGIDO`; `10` casos funcionales/sistema `APROBADO`; `0` defectos abiertos)**

---

## Alcance Arquitectónico en `sgrai-pwa`

De acuerdo con la separación estricta de roles definida para SGRAI (`AGENTS.md §1`), la aplicación de terreno `sgrai-pwa` opera exclusivamente para los perfiles **Patrulla Verificadora** (`PATRULLA_VERIFICADORA`) y **Delegado de Cuadrilla** (`DELEGADO_CUADRILLA`). Las funcionalidades administrativas del rol **Supervisor** correspondientes a HU-[46] —la interfaz `/gestion/reportes`, la selección de período, delegación o Evento ATP, la consulta del borrador y exportación del Informe Alfa 37G (`GET /api/reportes/senapred/alfa37g` y `/borrador`), el permiso RBAC `reportes:senapred:exportar` (migración `029_supervisor_permiso_senapred.ts`) y la auditoría de exportaciones— residen en `sgrai-web` y `sgrai-api`, quedando excluidas del cliente PWA.

En `sgrai-pwa`, la rama `feature/h46-exportar-reporte-senapred` implementa la contraparte operativa de captura en terreno que alimenta el cuadro de afectación a personas del Informe ALFA oficial (desagregación por sexo `H`/`M` y grupo etario Adultas `>= 18` / NNA `< 18` por familia):

1. Captura individualizada de integrantes del hogar (`sexo: 'H' | 'M'`, `edad: 0..120`) con despliegue inmediato y resumen en tiempo real (`Adultas` y `NNA (<18)`) dentro de `FamiliasTerrenoSection` (reutilizado en evaluación de prioridad HU-38 y cierre de verificación HU-39).
2. Sincronización bidireccional entre el arreglo `integrantes` y los contadores `nucleoFamiliarTotal`, `cantidadNinos` y `cantidadAdultosMayores` en `src/lib/validations/prioridad.ts`, junto con hidratación automática al activar FIBE o reconstruir reportes previos y normalización segura de familias remotas.
3. Preservación e hidratación de `integrantes` (incluyendo `clasificacionSenapred` opcional) en `src/services/prioridadService.ts`, `src/services/reporteVerificacionService.ts` y `src/types/offline.ts` (derivado directamente de `src/types/api-generated.d.ts`).
4. Sincronización del contrato OpenAPI en `src/types/api-generated.d.ts` (`IntegranteFamilia`, `SexoPersona`, `ClasificacionAfectacionPersonaSenapred`, `FamiliaAfectadaInput`, `FamiliaFibeIntegrantesInput`) y verificación de aislamiento de rutas/roles en `src/proxy.ts`.

---

## 1. Resumen Ejecutivo

En la auditoría inicial ejecutada el `15/12/2026 19:09 -03:00` se identificaron **4 defectos** (`1` de severidad **Alta** y `3` de severidad **Media**): omisión en el despliegue de `integrantes` al activar FIBE o hidratar fallback y pérdida de coherencia/fila fantasma al eliminar integrantes (`BUG-H46-PWA-01`), desalineación del tope `999` vs `500` y ausencia de validación cruzada entre `integrantes` y contadores (`BUG-H46-PWA-02`), campo `Edad` no vaciable en edición táctil, tipos manuales en `src/types/offline.ts` y falta de normalización en `reporteVerificacionService.ts` (`BUG-H46-PWA-03`), y brechas de cobertura automatizada y documentación (`BUG-H46-PWA-04`).

Tras aplicarse las correcciones en `fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)`, se ejecutó el ciclo completo de **Re-Test el `15/12/2026 22:22 - 22:24 -03:00`**, confirmando la **resolución integral de los 4 defectos sin regresiones**:

1. **`BUG-H46-PWA-01` (CORREGIDO):** `EvaluacionReporteCierreCard.tsx:824-869` invoca `sincronizarIntegrantesPorTotal` y `hidratarFamiliaConIntegrantes` al activar **Requiere Asistencia Social (Levantamiento Ficha FIBE)** (`nucleoTrasFibe: "4"`, `sexosVisiblesTrasFibe: 4`); `prioridadService.ts:181-194` y `EvaluacionPrioridadCard.tsx:136-146, 210-220, 484-494` aplican `hidratarFamiliaConIntegrantes` al reconstruir la familia fallback (`nucleo: 4`, `integrantesLen: 4`, `nnaLen: 1`); y `FamiliasTerrenoSection.tsx:307-312, 330-336, 482-490` incorpora `obtenerMinimoIntegrantes` para proteger el mínimo por obligatoriedad FIBE y vulnerabilidades (`btnQuitarDisabled: true`).
2. **`BUG-H46-PWA-02` (CORREGIDO):** `FamiliasTerrenoSection.tsx:64, 174-179` limita `nucleoFamiliarTotal` y `agregarIntegrante` a `MAX_INTEGRANTES_SINCRONIZADOS` (`500`); `prioridad.ts:266-267` retorna `nucleoFamiliarTotal: objetivo` (`500`) en `sincronizarIntegrantesPorTotal` (`sync505Nucleo: 500`, `sync505IntegrantesLen: 500`, `parsed505Ok: true`); y `familiaAfectadaSchema` / `validarCoherenciaFamiliaTerreno` (`prioridad.ts:401-460, 492-510`) rechazan desfases entre `integrantes` y `nucleoFamiliarTotal`, `cantidadNinos` o `cantidadAdultosMayores` (`parsedDesyncOk: false`).
3. **`BUG-H46-PWA-03` (CORREGIDO):** `FamiliasTerrenoSection.tsx:94, 449-479` introduce el estado `borradoresEdad` permitiendo vaciar temporalmente `Edad` sin disparar `onChange` ni reclasificar a NNA (`llamoOnChangeConVacio: false`), normalizando al salir del foco (`onBlur`); `src/types/api-generated.d.ts:18400-18410` actualiza `IntegranteFamilia.edad: number` y `src/types/offline.ts:153-158` deriva `SexoPersona`, `ClasificacionAfectacionPersonaSenapred` e `IntegranteFamiliaItem` desde `components['schemas']`; y `normalizarFamiliasTerreno` (`prioridad.ts:712-766`) sanitiza valores `null` e `integrantes` inválidos tanto en `prioridadService.ts:179` como en `reporteVerificacionService.ts:135-137`.
4. **`BUG-H46-PWA-04` (CORREGIDO):** Se incorporaron `+8` nuevas pruebas automatizadas en `FamiliasTerrenoSection.test.tsx` (`8`), `EvaluacionPrioridadCard.test.tsx` (`14`), `EvaluacionReporteCierreCard.test.tsx` (`11`), `prioridad.test.ts` (`15`), `prioridadService.test.ts` (`9`), `reporteVerificacionService.test.ts` (`7`) y `useConnectivity.test.ts` (`30`), y se actualizaron `docs/api/contratos-terreno.md`, `docs/manuals/H38-patrulla-asignar-prioridad.md`, `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` y `docs/qa/matrices/matriz-pruebas-terreno.md` (`84` suites / `589` pruebas).

| Indicador / Verificación | Auditoría Inicial (`15/12/2026 19:09`) | Re-Test Final (`15/12/2026 22:24`) | Observación Técnica |
|---|---|---|---|
| Total de ítems en matriz | `14` ítems (`4` `ABIERTO`, `10` `APROBADO`) | **`14` ítems (`4` `CORREGIDO`, `10` `APROBADO`)** | `100%` de hallazgos cerrados sin regresiones |
| Defectos abiertos por severidad | `0` Crítica, `1` Alta, `3` Media | **`0` abiertos** (`1` Alta, `3` Media cerrados) | `BUG-H46-PWA-01` .. `BUG-H46-PWA-04` verificados |
| Suite completa (`npm test -- --run`) | `84` archivos / `581` tests (`14.88s`, `exit 0`) | **`84` archivos / `589` tests (`21.09s`, `exit 0`)** | `+8` pruebas nuevas en `7` archivos de prueba |
| Subconjunto dirigido H46 / H38 / H39 (`npx vitest run`) | `9` archivos / `158` tests (`2.46s`, `exit 0`) | **`9` archivos / `166` tests (`4.55s`, `exit 0`)** | `100%` aprobado incluyendo casos `BUG-H46-PWA` |
| Filtro puntual (`npm test -- -t "BUG-H46-PWA"`) | N/A | **`7` archivos / `8` tests aprobados (`581` omitidos)** | `21.25s`, `exit 0` |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, `exit 0`) | **APROBADO (`0` errores, `exit 0`)** | Sin errores de compilación TypeScript |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | **APROBADO (`0` errores, `0` advertencias)** | Ejecución limpia en `exit 0` |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | **APROBADO (`exit 0`, `8/8` estáticas, `9` rutas)** | Next.js `16.3.4` Webpack (`13.8s` compile, `17.2s` TS) |
| Integración Gitflow (`git merge-tree --write-tree HEAD origin/develop`) | **APROBADO** (`0` conflictos, `0` detrás / `1` adelante) | **APROBADO (`0` conflictos, `0` detrás / `3` adelante)** | Árbol limpio sobre `origin/develop` |
| Estándar UI/UX, fuentes e higiene (`AGENTS.md`) | **APROBADO** (`0` emojis, `0` `next/font/google`, `0` `any`) | **APROBADO (`0` emojis, `0` `next/font/google`, `0` `any`)** | Controles táctiles `48px`, `border-radius: 0`, `lucide-react` |
| Verificación HTTP en vivo (`next start -p 3003` y `api:3001`) | **APROBADO** (`307`/`404`/`200`/`403` esperados) | **APROBADO (`307`/`404`/`200` verificados en `3003`)** | Aislamiento estricto contra rutas/permisos de `SUPERVISOR` |

---

## 2. Registro Técnico de Defectos

### `BUG-H46-PWA-01` — Despliegue omitido de `integrantes` al activar FIBE / hidratar fallback y pérdida de coherencia / fila fantasma al eliminar integrantes
- **Severidad:** **Alta** (Pérdida de datos demográficos SENAPRED / Inconsistencia de estado UI)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `15/12/2026 22:23 -03:00`)
- **Archivos afectados:**
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (`L824–872`)
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`L307–312`, `L330–336`, `L482–490`)
  - `src/lib/validations/prioridad.ts` (`hidratarFamiliaConIntegrantes`, `L695–708`)
  - `src/services/prioridadService.ts` (`L181–194`)
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (`L136–146`, `L210–220`, `L484–494`)
- **Hallazgo inicial (`15/12/2026 19:09`):**
  Activar FIBE en `EvaluacionReporteCierreCard.tsx` dejaba `nucleoFamiliarTotal >= 1` con `integrantes: undefined` (`sexosVisiblesTrasFibe: 0`); `prioridadService.ts` y `EvaluacionPrioridadCard.tsx` reconstruían `fam-1` sin `integrantes`; y `FamiliasTerrenoSection.tsx` permitía eliminar el último integrante bajo `contactoObligatorio: true` o con `personasDiscapacitadas: 1`.
- **Verificación de corrección en Re-Test (`15/12/2026 22:23`):**
  1. `EvaluacionReporteCierreCard.tsx:824-869` invoca `sincronizarIntegrantesPorTotal` e `hidratarFamiliaConIntegrantes`, desplegando inmediatamente las filas (`{"nucleoTrasFibe":"4","sexosVisiblesTrasFibe":4}`); verificado en `EvaluacionReporteCierreCard.test.tsx` (`11/11`).
  2. `prioridadService.ts:181-194` y `EvaluacionPrioridadCard.tsx` materializan `integrantes` vía `hidratarFamiliaConIntegrantes` (`{"nucleo":4,"integrantesLen":4,"nnaLen":1}`); verificado en `prioridadService.test.ts` (`9/9`) y `EvaluacionPrioridadCard.test.tsx` (`14/14`).
  3. `FamiliasTerrenoSection.tsx:307-312, 330-336, 482-490` define `obtenerMinimoIntegrantes`, deshabilita `Quitar integrante` (`btnQuitarDisabled: true`) y protege `eliminarIntegrante`; verificado en `FamiliasTerrenoSection.test.tsx` (`8/8`).

---

### `BUG-H46-PWA-02` — Desincronización de tope `999` vs `500` entre UI y esquema Zod/API, y falta de validación cruzada entre `integrantes` y contadores
- **Severidad:** **Media** (Inconsistencia de contrato cliente-servidor / Integridad de datos)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `15/12/2026 22:23 -03:00`)
- **Archivos afectados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`L64`, `L174–179`)
  - `src/lib/validations/prioridad.ts` (`contadorNucleoSchema`, `sincronizarIntegrantesPorTotal`, `familiaAfectadaSchema`, `validarCoherenciaFamiliaTerreno`)
  - `src/lib/validations/__tests__/prioridad.test.ts` (`L611–637`)
- **Hallazgo inicial (`15/12/2026 19:09`):**
  `FamiliasTerrenoSection.tsx` permitía `nucleoFamiliarTotal` hasta `999` mientras `MAX_INTEGRANTES_SINCRONIZADOS` truncaba a `500` (`sync505` generaba `nucleo: 505` con `500` integrantes), y `familiaAfectadaSchema` / `validarCoherenciaFamiliaTerreno` aprobaban desfases entre `integrantes` y los contadores (`parsedDesyncOk: true`).
- **Verificación de corrección en Re-Test (`15/12/2026 22:23`):**
  1. `FamiliasTerrenoSection.tsx:64, 174-179` y `contadorNucleoSchema` homologan el tope a `MAX_INTEGRANTES_SINCRONIZADOS` (`500`), y `sincronizarIntegrantesPorTotal` retorna `nucleoFamiliarTotal: objetivo` (`{"sync505Nucleo":500,"sync505IntegrantesLen":500,"parsed505Ok":true}`).
  2. `familiaAfectadaSchema` y `validarCoherenciaFamiliaTerreno` validan `integrantes.length === nucleoFamiliarTotal`, `resumen.ninos === cantidadNinos` y `resumen.adultosMayores === cantidadAdultosMayores`, rechazando desfases (`{"parsedDesyncOk":false,"cohDesyncError":"El total de integrantes debe coincidir con el listado desglosado."}`); verificado en `prioridad.test.ts` (`15/15`).

---

### `BUG-H46-PWA-03` — Input numérico `Edad` no vaciable en edición táctil, tipos OpenAPI manuales en `offline.ts` y ausencia de sanitización al hidratar familias en `reporteVerificacionService.ts`
- **Severidad:** **Media** (Usabilidad móvil en terreno / Cumplimiento contractual `AGENTS.md §3`)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `15/12/2026 22:23 -03:00`)
- **Archivos afectados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`L94`, `L449–479`)
  - `src/types/api-generated.d.ts` (`L18400–18410`)
  - `src/types/offline.ts` (`L153–158`)
  - `src/lib/validations/prioridad.ts` (`normalizarFamiliasTerreno`, `L712–766`)
  - `src/services/prioridadService.ts` (`L179`)
  - `src/services/reporteVerificacionService.ts` (`L135–137`)
- **Hallazgo inicial (`15/12/2026 19:09`):**
  Vaciar `Edad` convertía `''` en `0` (`NNA`) de inmediato; `offline.ts` declaraba manualmente `SexoPersona`, `ClasificacionAfectacionPersonaSenapred` e `IntegranteFamiliaItem` (con `edad: number` vs `number | null`); y `reporteVerificacionService.ts` realizaba cast directo de `familias` con campos `null`.
- **Verificación de corrección en Re-Test (`15/12/2026 22:23`):**
  1. `FamiliasTerrenoSection.tsx:94, 449-479` utiliza `borradoresEdad`, evitando invocar `onChange` al vaciar (`llamoOnChangeConVacio: false`) y normalizando en `onBlur`; verificado en `FamiliasTerrenoSection.test.tsx` (`8/8`).
  2. `src/types/api-generated.d.ts:18404` define `IntegranteFamilia.edad: number` y `src/types/offline.ts:153-158` deriva los 3 tipos desde `components['schemas']` (`tsc --noEmit` `exit 0`).
  3. `normalizarFamiliasTerreno` (`prioridad.ts:712-766`) es consumida por `prioridadService.ts:179` y `reporteVerificacionService.ts:135-137`, sanitizando `contactoNombre: null` a `""` y filtrando integrantes sin edad numérica válida (`0..120`); verificado en `reporteVerificacionService.test.ts` (`7/7`).

---

### `BUG-H46-PWA-04` — Cobertura de pruebas automatizadas insuficiente para `integrantes` fuera de `FamiliasTerrenoSection` y desactualización documental en `docs/`
- **Severidad:** **Media** (Aseguramiento de calidad / Documentación institucional `AGENTS.md §4–5`)
- **Estado:** **CORREGIDO** (Verificado en Re-Test el `15/12/2026 22:23 -03:00`)
- **Archivos afectados:**
  - `src/lib/validations/__tests__/prioridad.test.ts`, `src/services/__tests__/prioridadService.test.ts`, `src/services/__tests__/reporteVerificacionService.test.ts`
  - `src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx`, `src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx`, `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx`
  - `src/hooks/__tests__/useConnectivity.test.ts`
  - `docs/manuals/H38-patrulla-asignar-prioridad.md`, `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md`, `docs/api/contratos-terreno.md`, `docs/qa/matrices/matriz-pruebas-terreno.md`
- **Hallazgo inicial (`15/12/2026 19:09`):**
  Faltaban pruebas unitarias e integración para `integrantes` fuera de `FamiliasTerrenoSection.test.tsx`, y los manuales H38/H39, `contratos-terreno.md` y `matriz-pruebas-terreno.md` estaban desactualizados.
- **Verificación de corrección en Re-Test (`15/12/2026 22:23`):**
  1. Suite completa ampliada a `84` archivos / `589` tests (`+8` casos en `7` archivos), validando sincronización, validación cruzada, hidratación fallback, activación FIBE, edición vaciable de edad, sanitización de `null` y preservación en `outbox` (`useConnectivity.test.ts`, `30/30`).
  2. `docs/api/contratos-terreno.md:424, 447-458`, `docs/manuals/H38-patrulla-asignar-prioridad.md:84-85`, `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md:67` y `docs/qa/matrices/matriz-pruebas-terreno.md:38-40` (`84` suites / `589` pruebas) actualizados conforme a `AGENTS.md §5`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H46-PWA-01` | Despliegue inmediato de `integrantes` al activar FIBE o hidratar fallback y protección de fila mínima / vulnerabilidades al eliminar integrantes | Funcional / Integridad UI-Estado | Componentes / Servicios | Alta | `EvaluacionReporteCierreCard` con `personasAfectadasPrevias: 4`, `FamiliasTerrenoSection` con `contactoObligatorio: true` o `personasDiscapacitadas: 1`, y reporte previo en `prioridadService` sin `familias` | Toggle switch FIBE ON; clic en `Quitar integrante #1` con `contactoObligatorio: true` y `personasDiscapacitadas: 1`; `obtenerReportesPrioridadMision` con `nucleoFamiliarTotal: 4` | Al activar FIBE o hidratar `nucleo > 0`, materializar y mostrar filas de sexo/edad; impedir dejar `integrantes: []` con `nucleo: 1` bajo FIBE y respetar `minimoNucleo` al quitar | Re-Test exitoso: FIBE ON genera `nucleoTrasFibe: "4"` con `sexosVisiblesTrasFibe: 4`; `btnQuitarDisabled: true`; fallback hidrata `4` integrantes (`1` NNA); suites `11/11`, `14/14`, `9/9` y `8/8` aprobadas | CORREGIDO | 15/12/2026 19:09 | 15/12/2026 22:23 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `BUG-H46-PWA-02` | Consistencia de tope `500` entre `FamiliasTerrenoSection`, `prioridad.ts` y `sgrai-api`, y validación cruzada `integrantes` vs contadores | Contrato / Validación | Unitaria / Componentes | Media | `FamiliasTerrenoSection`, `sincronizarIntegrantesPorTotal`, `sincronizarIntegrantesPorEtario` y `familiaAfectadaSchema` | `sincronizarIntegrantesPorTotal(fam, 505)` y `familiaAfectadaSchema.safeParse` / `validarCoherenciaFamiliaTerreno` con `nucleoFamiliarTotal: 4, cantidadNinos: 0, integrantes: [{ sexo: 'M', edad: 10 }]` | Tope homologado a `500` en UI y esquema; rechazo Zod/UI si `integrantes` desincroniza contra `nucleoFamiliarTotal`, `cantidadNinos` o `cantidadAdultosMayores` | Re-Test exitoso: `sync505` acota a `500` (`sync505Nucleo: 500`, `sync505IntegrantesLen: 500`, `parsed505Ok: true`); desfase rechazado (`parsedDesyncOk: false`, `cohDesyncError` definido); `prioridad.test.ts` `15/15` | CORREGIDO | 15/12/2026 19:09 | 15/12/2026 22:23 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `BUG-H46-PWA-03` | Edición vaciable del campo `Edad`, derivación OpenAPI en `src/types/offline.ts` y normalización de `familias`/`integrantes` en `reporteVerificacionService.ts` | UX Terreno / Contrato OpenAPI | Componentes / Servicios / Estática | Media | `FamiliasTerrenoSection` con integrante de edad `30`; `offline.ts` frente a `api-generated.d.ts`; `reporteVerificacionService` con `reportesTerreno` crudo | `fireEvent.change` de `Edad` a `""` y luego `"45"` + `blur`; revisión de `offline.ts:153-158` y `api-generated.d.ts:18404`; `obtenerReporteVerificacionMision` con `contactoNombre: null` y `edad: null` | Permitir vaciar temporalmente `Edad` sin forzar `0` ni NNA; derivar tipos desde `api-generated.d.ts`; normalizar `familias` e `integrantes` al hidratar cierre H39 | Re-Test exitoso: `llamoOnChangeConVacio: false`, `45` actualizado en `blur` con `cantidadNinos: 0`; tipos derivados de `components['schemas']`; `normalizarFamiliasTerreno` sanitiza `null` y filtra `edad: null` (`7/7` y `8/8`) | CORREGIDO | 15/12/2026 19:09 | 15/12/2026 22:23 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `BUG-H46-PWA-04` | Cobertura automatizada para `integrantes` en esquemas/servicios/tarjetas/outbox y actualización documental H38/H39/contratos/matriz | Calidad / Cobertura / Documental | Unitaria / Integración / Docs | Media | Rama `feature/h46-exportar-reporte-senapred` revisada frente a `AGENTS.md §4-5` | Ejecución `npm test -- --run`, `npm test -- -t "BUG-H46-PWA"` e inspección de `H38`, `H39`, `contratos-terreno.md` y `matriz-pruebas-terreno.md` | Pruebas unitarias e integración cubriendo validaciones, servicios, tarjetas y `outbox` (`useConnectivity`), más documentación y métricas actualizadas (`84`/`589`) | Re-Test exitoso: `84` suites / `589` tests (`21.09s`), `8/8` tests `BUG-H46-PWA` aprobados incluyendo `AJUSTAR_PRIORIDAD` en `outbox`; manuales H38/H39, `contratos-terreno.md` y matriz (`84`/`589`) alineados | CORREGIDO | 15/12/2026 19:09 | 15/12/2026 22:23 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `CP-H46-PWA-01` | Inicialización automática de `1` integrante por defecto con `contactoObligatorio: true` y despliegue inmediato al aumentar `Tamaño núcleo familiar` | Funcional / UI | Componentes | Crítica | `FamiliasTerrenoSection` montado con `nucleoFamiliarTotal: 0` y en modo `contactoObligatorio: true` al añadir familia | Clic en `Aumentar Tamaño núcleo familiar Familia #1` y clic en `Añadir otra familia afectada` con `contactoObligatorio: true` | Al pasar de `0` a `1` integrante despliega de inmediato el grupo `Sexo integrante #1` (`Hombre (H)` por defecto) y campo `Edad`; con `contactoObligatorio: true` crea familia con `1` integrante | Verificado en Re-Test: `FamiliasTerrenoSection.test.tsx` (`8/8` en `823ms`) confirma despliegue inmediato de fila `#1` con `sexo: 'H'` | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:23 | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-02` | Selección táctil `Hombre (H)` / `Mujer (M)`, cambio de edad y recálculo automático de chips SENAPRED (`Adultas` y `NNA <18`) y contadores | Funcional / UI | Componentes | Crítica | `FamiliasTerrenoSection` con integrante inicial `sexo: 'H'`, `edad: 30` y familia mixta (`H` 40 años, `M` 10 años) | Clic en `Mujer (M)`, `Agregar integrante` y cambio de edad a `70` en integrante `#1` | Actualiza `aria-pressed`, chips `Adultas: X H / Y M` y `NNA (<18): X H / Y M`, `nucleoFamiliarTotal`, `cantidadNinos` y `cantidadAdultosMayores` automáticamente | Verificado en Re-Test: `FamiliasTerrenoSection.test.tsx` (`8/8` en `823ms`) confirma `integrantes` `3`, `nucleoFamiliarTotal: 3` y `cantidadAdultosMayores: 1` | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:23 | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-03` | Sincronización bidireccional desde contadores etarios (`Cantidad de niños`, `Adultos mayores`) y recorte de adultos al disminuir núcleo familiar | Funcional / Regla UX | Unitaria / Componentes | Alta | `FamiliasTerrenoSection` con `1` integrante `M` (`edad: 30`), incremento etario a `1` niño, aumento a `2` integrantes y decremento a `1` | Secuencia `Aumentar Cantidad de niños` -> `Aumentar Tamaño núcleo familiar` -> `Disminuir Tamaño núcleo familiar` | Ajusta edad de adulto (`30` -> `10`) preservando `sexo: 'M'`, y al disminuir total prioriza eliminar adultos `18..64` manteniendo al niño registrado | Verificado en Re-Test en `FamiliasTerrenoSection.test.tsx` (`8/8`) y `prioridad.test.ts` (`15/15`): `cantidadNinos: 1` con `sexo: 'M'` y `edad < 18` tras recortar de `2` a `1` | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:23 | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-04` | Detección de familia placeholder vacía (`esFamiliaVaciaPlaceholder`) considerando `(fam.integrantes?.length ?? 0) === 0` | Funcional / Regresión H31-H39 | Unitaria | Alta | `esFamiliaVaciaPlaceholder` evaluada sobre familia inicial vacía vs familia con `integrantes` | `VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0]` sin y con `integrantes` en `prioridad.test.ts` y `EvaluacionReporteCierreCard.test.tsx` | Retorna `true` solo si todos los contadores, textos e `integrantes` están vacíos; preserva `personas_afectadas` manual cuando no hay datos familiares | Verificado en Re-Test: `prioridad.test.ts` (`15/15`), `EvaluacionReporteCierreCard.test.tsx` (`11/11`) y `reporteVerificacionService.test.ts` (`7/7`) | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:23 | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-05` | Hidratación y acotamiento seguro de `integrantes` (`sexo`, `edad` `0..120`, `clasificacionSenapred`) en `obtenerReportesPrioridadMision` y `normalizarFamiliasTerreno` | Funcional / Servicio | Unitaria / Servicios | Alta | Reporte remoto en `mision.datosAdicionales.reportesTerreno` con `detallesEvaluacion.familias[].integrantes` | Llamada a `obtenerReportesPrioridadMision` y `obtenerReporteVerificacionMision` con `integrantes` válidos e inválidos | Filtra ítems sin `sexo` válido o `edad` numérica `0..120`, trunca valores decimales y preserva `id` y `clasificacionSenapred` | Verificado en Re-Test en `prioridadService.test.ts` (`9/9`), `reporteVerificacionService.test.ts` (`7/7`) y `prioridad.test.ts` (`15/15`) | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:23 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `CP-H46-PWA-06` | Sincronización del contrato OpenAPI generado en `src/types/api-generated.d.ts` con esquemas H46 de `sgrai-api` | Contrato OpenAPI | Estática | Alta | `src/types/api-generated.d.ts` comparado frente a `sgrai-api` en rama H46 | Inspección de `IntegranteFamilia`, `SexoPersona`, `ClasificacionAfectacionPersonaSenapred`, `FamiliaFibeIntegrantesInput` y `/api/reportes/senapred/alfa37g*` | Contrato generado contiene `IntegranteFamilia` (`edad: number`), `FamiliaFibeIntegrantesInput` y tipos derivados en `offline.ts` | Verificado en Re-Test: `src/types/api-generated.d.ts:18400-18410, 27695-27702`, `src/types/offline.ts:153-158` y `npx tsc --noEmit` (`exit 0`) | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:22 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `CP-H46-PWA-07` | Aislamiento estricto de rol `SUPERVISOR` (`AGENTS.md §1`), protección JWT en `src/proxy.ts`, RBAC `reportes:senapred:exportar` en API y assets PWA | Seguridad / RBAC / Arquitectura | Sistema / HTTP | Crítica | Servidor `next start -p 3003` activo sobre el build de Re-Test y validación previa en `sgrai-api` | `GET /terreno/patrulla/misiones` y `/terreno/gestion/reportes` sin cookie, con JWT `SUPERVISOR` y con JWT `PATRULLA_VERIFICADORA`; `sw.js`, `manifest.webmanifest` y `GET /api/reportes/senapred/alfa37g` | `307` sin cookie; `307 ?motivo=rol_no_terreno` para `SUPERVISOR`; `200 OK` en ruta patrulla y `404` en `/terreno/gestion/reportes`; `403` en API SENAPRED para patrulla; `sw.js` y `manifest.webmanifest` `200 OK` | Verificado en Re-Test sobre `127.0.0.1:3003` (`307`, `404`, `200 OK`, `Service-Worker-Allowed: /terreno`, `application/manifest+json`) junto con `403` RBAC en `localhost:3001` | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:24 | fix(auth): validar rol y expiracion JWT en proxy y evitar bucle de recarga en terreno |
| `CP-H46-PWA-08` | Cumplimiento de diseño Flat UI (`0px`), ergonomía táctil `>= 48px`, `lucide-react` exclusivo, Noto Sans local y cero `any` en código H46 | UI / Estática / Estándar | Estática | Alta | Archivos modificados en `feature/h46-exportar-reporte-senapred` en `HEAD` | Inspección CSS de `FamiliasTerrenoSection.module.css`, regex emojis, `grep next/font/google` y `rg "\bany\b"` | Controles `.btnAgregarIntegrante`, `.sexoBtn`, `.edadInput` y `.btnQuitarIntegrante` con `min-height: 48px` y `border-radius: 0`; `0` emojis; `0` `next/font/google`; `0` `any` | Verificado en Re-Test: `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`, `OK: sin any en H46` y reglas CSS conformes | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:22 | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-09` | Estado de integración Gitflow respecto a `origin/develop` sin colisiones de fusión | Integración Gitflow | Estática / SCM | Media | Rama `feature/h46-exportar-reporte-senapred` en `HEAD` comparada con `origin/develop` | `git merge-tree --write-tree HEAD origin/develop` y `git rev-list --left-right --count origin/develop...HEAD` | Árbol de fusión limpio (`exit 0`) sin conflictos pendientes con `origin/develop` | Verificado en Re-Test: `exit 0`, `0` conflictos y divergencia `0\t3` (`0` commits detrás, `3` commits adelante de `origin/develop`) | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:22 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |
| `CP-H46-PWA-10` | Regresión integral de suite Vitest (`84/84`), `tsc --noEmit`, ESLint (`0` warnings) y compilación productiva `next build` | Regresión / Compilación | Sistema | Crítica | Workspace limpio con dependencias instaladas tras fixes H46 | `npm test -- --run`, `npx tsc --noEmit`, `npm run lint` y `npm run build` | `100%` de suites en verde, `0` errores TS, `0` errores/warnings ESLint y build productivo completo (`exit 0`) | Verificado en Re-Test: `84/84` archivos (`589/589` tests en `21.09s`), `tsc` `exit 0`, `lint` `0` errores/`0` warnings, `next build` exitoso (`8/8` estáticas, `9` rutas) | APROBADO | 15/12/2026 19:09 | 15/12/2026 22:24 | fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04) |

---

## 4. Bloque TSV Consolidado

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H46-PWA-01	Despliegue inmediato de integrantes al activar FIBE o hidratar fallback y protección de fila mínima / vulnerabilidades al eliminar integrantes	Funcional / Integridad UI-Estado	Componentes / Servicios	Alta	EvaluacionReporteCierreCard con personasAfectadasPrevias: 4, FamiliasTerrenoSection con contactoObligatorio: true o personasDiscapacitadas: 1, y reporte previo en prioridadService sin familias	Toggle switch FIBE ON; clic en Quitar integrante #1 con contactoObligatorio: true y personasDiscapacitadas: 1; obtenerReportesPrioridadMision con nucleoFamiliarTotal: 4	Al activar FIBE o hidratar nucleo > 0, materializar y mostrar filas de sexo/edad; impedir dejar integrantes: [] con nucleo: 1 bajo FIBE y respetar minimoNucleo al quitar	Re-Test exitoso: FIBE ON genera nucleoTrasFibe: 4 con sexosVisiblesTrasFibe: 4; btnQuitarDisabled: true; fallback hidrata 4 integrantes (1 NNA); suites 11/11, 14/14, 9/9 y 8/8 aprobadas	CORREGIDO	15/12/2026 19:09	15/12/2026 22:23	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
BUG-H46-PWA-02	Consistencia de tope 500 entre FamiliasTerrenoSection, prioridad.ts y sgrai-api, y validación cruzada integrantes vs contadores	Contrato / Validación	Unitaria / Componentes	Media	FamiliasTerrenoSection, sincronizarIntegrantesPorTotal, sincronizarIntegrantesPorEtario y familiaAfectadaSchema	sincronizarIntegrantesPorTotal(fam, 505) y familiaAfectadaSchema.safeParse / validarCoherenciaFamiliaTerreno con nucleoFamiliarTotal: 4, cantidadNinos: 0, integrantes: [{ sexo: M, edad: 10 }]	Tope homologado a 500 en UI y esquema; rechazo Zod/UI si integrantes desincroniza contra nucleoFamiliarTotal, cantidadNinos o cantidadAdultosMayores	Re-Test exitoso: sync505 acota a 500 (sync505Nucleo: 500, sync505IntegrantesLen: 500, parsed505Ok: true); desfase rechazado (parsedDesyncOk: false, cohDesyncError definido); prioridad.test.ts 15/15	CORREGIDO	15/12/2026 19:09	15/12/2026 22:23	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
BUG-H46-PWA-03	Edición vaciable del campo Edad, derivación OpenAPI en src/types/offline.ts y normalización de familias/integrantes en reporteVerificacionService.ts	UX Terreno / Contrato OpenAPI	Componentes / Servicios / Estática	Media	FamiliasTerrenoSection con integrante de edad 30; offline.ts frente a api-generated.d.ts; reporteVerificacionService con reportesTerreno crudo	fireEvent.change de Edad a "" y luego "45" + blur; revisión de offline.ts:153-158 y api-generated.d.ts:18404; obtenerReporteVerificacionMision con contactoNombre: null y edad: null	Permitir vaciar temporalmente Edad sin forzar 0 ni NNA; derivar tipos desde api-generated.d.ts; normalizar familias e integrantes al hidratar cierre H39	Re-Test exitoso: llamoOnChangeConVacio: false, 45 actualizado en blur con cantidadNinos: 0; tipos derivados de components[schemas]; normalizarFamiliasTerreno sanitiza null y filtra edad: null (7/7 y 8/8)	CORREGIDO	15/12/2026 19:09	15/12/2026 22:23	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
BUG-H46-PWA-04	Cobertura automatizada para integrantes en esquemas/servicios/tarjetas/outbox y actualización documental H38/H39/contratos/matriz	Calidad / Cobertura / Documental	Unitaria / Integración / Docs	Media	Rama feature/h46-exportar-reporte-senapred revisada frente a AGENTS.md §4-5	Ejecución npm test -- --run, npm test -- -t "BUG-H46-PWA" e inspección de H38, H39, contratos-terreno.md y matriz-pruebas-terreno.md	Pruebas unitarias e integración cubriendo validaciones, servicios, tarjetas y outbox (useConnectivity), más documentación y métricas actualizadas (84/589)	Re-Test exitoso: 84 suites / 589 tests (21.09s), 8/8 tests BUG-H46-PWA aprobados incluyendo AJUSTAR_PRIORIDAD en outbox; manuales H38/H39, contratos-terreno.md y matriz (84/589) alineados	CORREGIDO	15/12/2026 19:09	15/12/2026 22:23	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
CP-H46-PWA-01	Inicialización automática de 1 integrante por defecto con contactoObligatorio: true y despliegue inmediato al aumentar Tamaño núcleo familiar	Funcional / UI	Componentes	Crítica	FamiliasTerrenoSection montado con nucleoFamiliarTotal: 0 y en modo contactoObligatorio: true al añadir familia	Clic en Aumentar Tamaño núcleo familiar Familia #1 y clic en Añadir otra familia afectada con contactoObligatorio: true	Al pasar de 0 a 1 integrante despliega de inmediato el grupo Sexo integrante #1 (Hombre (H) por defecto) y campo Edad; con contactoObligatorio: true crea familia con 1 integrante	Verificado en Re-Test: FamiliasTerrenoSection.test.tsx (8/8 en 823ms) confirma despliegue inmediato de fila #1 con sexo: H	APROBADO	15/12/2026 19:09	15/12/2026 22:23	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-02	Selección táctil Hombre (H) / Mujer (M), cambio de edad y recálculo automático de chips SENAPRED (Adultas y NNA <18) y contadores	Funcional / UI	Componentes	Crítica	FamiliasTerrenoSection con integrante inicial sexo: H, edad: 30 y familia mixta (H 40 años, M 10 años)	Clic en Mujer (M), Agregar integrante y cambio de edad a 70 en integrante #1	Actualiza aria-pressed, chips Adultas: X H / Y M y NNA (<18): X H / Y M, nucleoFamiliarTotal, cantidadNinos y cantidadAdultosMayores automáticamente	Verificado en Re-Test: FamiliasTerrenoSection.test.tsx (8/8 en 823ms) confirma integrantes 3, nucleoFamiliarTotal: 3 y cantidadAdultosMayores: 1	APROBADO	15/12/2026 19:09	15/12/2026 22:23	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-03	Sincronización bidireccional desde contadores etarios (Cantidad de niños, Adultos mayores) y recorte de adultos al disminuir núcleo familiar	Funcional / Regla UX	Unitaria / Componentes	Alta	FamiliasTerrenoSection con 1 integrante M (edad: 30), incremento etario a 1 niño, aumento a 2 integrantes y decremento a 1	Secuencia Aumentar Cantidad de niños -> Aumentar Tamaño núcleo familiar -> Disminuir Tamaño núcleo familiar	Ajusta edad de adulto (30 -> 10) preservando sexo: M, y al disminuir total prioriza eliminar adultos 18..64 manteniendo al niño registrado	Verificado en Re-Test en FamiliasTerrenoSection.test.tsx (8/8) y prioridad.test.ts (15/15): cantidadNinos: 1 con sexo: M y edad < 18 tras recortar de 2 a 1	APROBADO	15/12/2026 19:09	15/12/2026 22:23	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-04	Detección de familia placeholder vacía (esFamiliaVaciaPlaceholder) considerando (fam.integrantes?.length ?? 0) === 0	Funcional / Regresión H31-H39	Unitaria	Alta	esFamiliaVaciaPlaceholder evaluada sobre familia inicial vacía vs familia con integrantes	VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0] sin y con integrantes en prioridad.test.ts y EvaluacionReporteCierreCard.test.tsx	Retorna true solo si todos los contadores, textos e integrantes están vacíos; preserva personas_afectadas manual cuando no hay datos familiares	Verificado en Re-Test: prioridad.test.ts (15/15), EvaluacionReporteCierreCard.test.tsx (11/11) y reporteVerificacionService.test.ts (7/7)	APROBADO	15/12/2026 19:09	15/12/2026 22:23	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-05	Hidratación y acotamiento seguro de integrantes (sexo, edad 0..120, clasificacionSenapred) en obtenerReportesPrioridadMision y normalizarFamiliasTerreno	Funcional / Servicio	Unitaria / Servicios	Alta	Reporte remoto en mision.datosAdicionales.reportesTerreno con detallesEvaluacion.familias[].integrantes	Llamada a obtenerReportesPrioridadMision y obtenerReporteVerificacionMision con integrantes válidos e inválidos	Filtra ítems sin sexo válido o edad numérica 0..120, trunca valores decimales y preserva id y clasificacionSenapred	Verificado en Re-Test en prioridadService.test.ts (9/9), reporteVerificacionService.test.ts (7/7) y prioridad.test.ts (15/15)	APROBADO	15/12/2026 19:09	15/12/2026 22:23	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
CP-H46-PWA-06	Sincronización del contrato OpenAPI generado en src/types/api-generated.d.ts con esquemas H46 de sgrai-api	Contrato OpenAPI	Estática	Alta	src/types/api-generated.d.ts comparado frente a sgrai-api en rama H46	Inspección de IntegranteFamilia, SexoPersona, ClasificacionAfectacionPersonaSenapred, FamiliaFibeIntegrantesInput y /api/reportes/senapred/alfa37g*	Contrato generado contiene IntegranteFamilia (edad: number), FamiliaFibeIntegrantesInput y tipos derivados en offline.ts	Verificado en Re-Test: src/types/api-generated.d.ts:18400-18410, 27695-27702, src/types/offline.ts:153-158 y npx tsc --noEmit (exit 0)	APROBADO	15/12/2026 19:09	15/12/2026 22:22	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
CP-H46-PWA-07	Aislamiento estricto de rol SUPERVISOR (AGENTS.md §1), protección JWT en src/proxy.ts, RBAC reportes:senapred:exportar en API y assets PWA	Seguridad / RBAC / Arquitectura	Sistema / HTTP	Crítica	Servidor next start -p 3003 activo sobre el build de Re-Test y validación previa en sgrai-api	GET /terreno/patrulla/misiones y /terreno/gestion/reportes sin cookie, con JWT SUPERVISOR y con JWT PATRULLA_VERIFICADORA; sw.js, manifest.webmanifest y GET /api/reportes/senapred/alfa37g	307 sin cookie; 307 ?motivo=rol_no_terreno para SUPERVISOR; 200 OK en ruta patrulla y 404 en /terreno/gestion/reportes; 403 en API SENAPRED para patrulla; sw.js y manifest.webmanifest 200 OK	Verificado en Re-Test sobre 127.0.0.1:3003 (307, 404, 200 OK, Service-Worker-Allowed: /terreno, application/manifest+json) junto con 403 RBAC en localhost:3001	APROBADO	15/12/2026 19:09	15/12/2026 22:24	fix(auth): validar rol y expiracion JWT en proxy y evitar bucle de recarga en terreno
CP-H46-PWA-08	Cumplimiento de diseño Flat UI (0px), ergonomía táctil >= 48px, lucide-react exclusivo, Noto Sans local y cero any en código H46	UI / Estática / Estándar	Estática	Alta	Archivos modificados en feature/h46-exportar-reporte-senapred en HEAD	Inspección CSS de FamiliasTerrenoSection.module.css, regex emojis, grep next/font/google y rg "\bany\b"	Controles .btnAgregarIntegrante, .sexoBtn, .edadInput y .btnQuitarIntegrante con min-height: 48px y border-radius: 0; 0 emojis; 0 next/font/google; 0 any	Verificado en Re-Test: EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts, OK: sin any en H46 y reglas CSS conformes	APROBADO	15/12/2026 19:09	15/12/2026 22:22	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-09	Estado de integración Gitflow respecto a origin/develop sin colisiones de fusión	Integración Gitflow	Estática / SCM	Media	Rama feature/h46-exportar-reporte-senapred en HEAD comparada con origin/develop	git merge-tree --write-tree HEAD origin/develop y git rev-list --left-right --count origin/develop...HEAD	Árbol de fusión limpio (exit 0) sin conflictos pendientes con origin/develop	Verificado en Re-Test: exit 0, 0 conflictos y divergencia 0/3 (0 commits detrás, 3 commits adelante de origin/develop)	APROBADO	15/12/2026 19:09	15/12/2026 22:22	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
CP-H46-PWA-10	Regresión integral de suite Vitest (84/84), tsc --noEmit, ESLint (0 warnings) y compilación productiva next build	Regresión / Compilación	Sistema	Crítica	Workspace limpio con dependencias instaladas tras fixes H46	npm test -- --run, npx tsc --noEmit, npm run lint y npm run build	100% de suites en verde, 0 errores TS, 0 errores/warnings ESLint y build productivo completo (exit 0)	Verificado en Re-Test: 84/84 archivos (589/589 tests en 21.09s), tsc exit 0, lint 0 errores/0 warnings, next build exitoso (8/8 estáticas, 9 rutas)	APROBADO	15/12/2026 19:09	15/12/2026 22:24	fix(terreno): resolver observaciones qa ronda 2 integrantes sexo y edad (BUG-H46-PWA-01..04)
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable (Re-Test `15/12/2026`)

### 5.1 Suite Automatizada Completa, Subconjunto H46 y Filtro `-t` (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada en Re-Test (`15/12/2026 22:22`):

```text
 Test Files  84 passed (84)
      Tests  589 passed (589)
   Start at  22:22:23
   Duration  21.09s (transform 8.72s, setup 25.03s, collect 45.68s, tests 47.93s, environment 112.02s, prepare 13.20s)
```

*(Auditoría inicial `15/12/2026 19:03`: `84` archivos / `581` pruebas en `14.88s`).*

Ejecutar los `9` archivos vinculados con captura de familias, prioridad, cierre de verificación y sincronización offline:

```bash
npx vitest run \
  src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx \
  src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx \
  src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx \
  src/lib/validations/__tests__/prioridad.test.ts \
  src/lib/validations/__tests__/reporteVerificacion.test.ts \
  src/services/__tests__/prioridadService.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts
```

Salida observada en Re-Test (`15/12/2026 22:23`):

```text
 ✓ src/lib/validations/__tests__/reporteVerificacion.test.ts (7 tests) 14ms
 ✓ src/lib/validations/__tests__/prioridad.test.ts (15 tests) 28ms
 ✓ src/services/__tests__/prioridadService.test.ts (9 tests) 40ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (7 tests) 43ms
 ✓ src/services/__tests__/misionesService.test.ts (65 tests) 91ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (30 tests) 298ms
 ✓ src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx (8 tests) 823ms
 ✓ src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx (11 tests) 1614ms
 ✓ src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx (14 tests) 1797ms

 Test Files  9 passed (9)
      Tests  166 passed (166)
   Start at  22:23:10
   Duration  4.55s (transform 1.91s, setup 1.73s, collect 5.86s, tests 4.75s, environment 9.03s, prepare 1.66s)
```

Ejecutar los filtros puntuales `-t "BUG-H46-PWA"` y `-t "sexo y edad"`:

```bash
npm test -- -t "BUG-H46-PWA"
npm test -- -t "sexo y edad"
```

Salidas observadas:

```text
 Test Files  7 passed | 77 skipped (84)
      Tests  8 passed | 581 skipped (589)
   Start at  22:23:16
   Duration  21.25s (transform 10.96s, setup 32.53s, collect 71.84s, tests 3.42s, environment 131.14s, prepare 17.74s)
```

```text
 Test Files  1 passed | 83 skipped (84)
      Tests  1 passed | 580 skipped (581)
   Duration  10.76s
```

### 5.2 Verificación Determinista en Tiempo de Ejecución (`BUG-H46-PWA-01`, `BUG-H46-PWA-02`, `BUG-H46-PWA-03`)

Ejecución Node (`esbuild`) + JSDOM sobre el código corregido en `HEAD`:

```bash
node -e '
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:3002/terreno/patrulla/misiones/1" });
global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(global, "navigator", { value: dom.window.navigator, configurable: true });
global.HTMLElement = dom.window.HTMLElement;
global.HTMLInputElement = dom.window.HTMLInputElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent;
global.KeyboardEvent = dom.window.KeyboardEvent;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);

const React = require("react");
const { render, screen, fireEvent, cleanup } = require("@testing-library/react");

const aliasPlugin = {
  name: "at-alias-and-css",
  setup(build) {
    build.onResolve({ filter: /\.module\.css$/ }, (args) => ({ path: args.path, namespace: "css-stub" }));
    build.onLoad({ filter: /.*/, namespace: "css-stub" }, () => ({
      contents: "export default new Proxy({}, { get: (_, prop) => String(prop) });",
      loader: "js",
    }));
    build.onResolve({ filter: /^@\// }, (args) => {
      const base = path.join(process.cwd(), "src", args.path.slice(2));
      for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
        if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
          return { path: base + ext };
        }
      }
      return { path: base };
    });
  },
};

async function loadTs(entry, externals = ["idb", "lucide-react", "next/*"]) {
  const res = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
    plugins: [aliasPlugin],
    external: externals,
  });
  const code = res.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", code);
  fn(mod.exports, require, mod, entry, path.dirname(entry));
  return mod.exports;
}

(async () => {
  const prio = await loadTs("src/lib/validations/prioridad.ts");
  const prioSvc = await loadTs("src/services/prioridadService.ts");
  const repSvc = await loadTs("src/services/reporteVerificacionService.ts");
  const { EvaluacionReporteCierreCard } = await loadTs("src/components/misiones/EvaluacionReporteCierreCard.tsx", ["react", "react-dom", "lucide-react", "idb", "next/*", "zod"]);
  const { FamiliasTerrenoSection } = await loadTs("src/components/misiones/FamiliasTerrenoSection.tsx", ["react", "react-dom", "lucide-react", "idb", "next/*", "zod"]);

  const famBase = {
    id: "fam-1",
    nucleoFamiliarTotal: 0,
    cantidadNinos: 0,
    cantidadAdultosMayores: 0,
    personasDiscapacitadas: 0,
    personasElectrodependientes: 0,
    mascotasAfectadas: 0,
    nivelCompromisoVivienda: "SIN_DANO",
  };

  const sync505 = prio.sincronizarIntegrantesPorTotal(famBase, 505);
  const parsed505 = prio.familiaAfectadaSchema.safeParse({ ...famBase, ...sync505 });
  const parsedDesync = prio.familiaAfectadaSchema.safeParse({
    ...famBase,
    nucleoFamiliarTotal: 4,
    cantidadNinos: 0,
    integrantes: [{ id: "i1", sexo: "M", edad: 10 }],
  });
  const cohDesync = prio.validarCoherenciaFamiliaTerreno({
    ...famBase,
    nucleoFamiliarTotal: 4,
    cantidadNinos: 0,
    integrantes: [{ id: "i1", sexo: "M", edad: 10 }],
  });

  const reportesFallback = prioSvc.obtenerReportesPrioridadMision({
    id: "m1",
    incidenteId: "i1",
    codigoIncidente: "INC-1",
    tipologia: "Inundación",
    direccion: "Valdivia",
    prioridad: "ALTA",
    estado: "EN_CURSO",
    fechaDespacho: "2026-12-15T10:00:00Z",
    actualizadoEn: "2026-12-15T10:00:00Z",
    datosAdicionales: {
      reportesTerreno: [{
        id: "rep-1",
        tipoReporte: "EVALUACION_PRIORIDAD",
        versionReporte: 1,
        nucleoFamiliarTotal: 4,
        cantidadNinos: 1,
      }],
    },
  });

  const repCierreNormalizado = repSvc.obtenerReporteVerificacionMision({
    id: "m1",
    incidenteId: "i1",
    codigoIncidente: "INC-1",
    tipologia: "Inundación",
    direccion: "Valdivia",
    prioridad: "ALTA",
    estado: "COMPLETADA",
    fechaDespacho: "2026-12-15T10:00:00Z",
    actualizadoEn: "2026-12-15T10:00:00Z",
    datosAdicionales: {
      reportesTerreno: [{
        id: "rep-cierre-1",
        tipoReporte: "VERIFICACION_CIERRE",
        dictamen: "REQUIERE_CUADRILLA",
        resumenTecnico: "Resumen tecnico de prueba",
        personasAfectadas: 1,
        requiereAsistenciaSocial: true,
        detallesEvaluacion: {
          familias: [{
            id: "fam-1",
            nucleoFamiliarTotal: 1,
            contactoNombre: null,
            integrantes: [{ id: "int-1", sexo: "M", edad: null }, { id: "int-2", sexo: "H", edad: 28 }],
          }],
        },
      }],
    },
  });

  render(React.createElement(EvaluacionReporteCierreCard, {
    misionActual: {
      id: "60000000-0000-4000-8000-000000000001",
      incidenteId: "50000000-0000-4000-8000-000000000001",
      codigoIncidente: "INC-2026-001",
      tipologia: "Inundación",
      direccion: "Valdivia",
      prioridad: "ALTA",
      estado: "EN_CURSO",
      fechaDespacho: "2026-12-15T10:00:00Z",
      actualizadoEn: "2026-12-15T10:00:00Z",
      datosAdicionales: { prioridadEvaluada: true, personasAfectadasPrevias: 4 },
    },
  }));
  fireEvent.click(screen.getByRole("switch", { name: /Requiere Asistencia Social/i }));
  const nucleoTrasFibe = screen.getByTestId("valor-nucleoFamiliarTotal").textContent;
  const sexosVisiblesTrasFibe = screen.queryAllByRole("group", { name: /Sexo integrante/i }).length;
  cleanup();

  let cambioFibe = null;
  render(React.createElement(FamiliasTerrenoSection, {
    familias: [{
      id: "fam-1",
      nucleoFamiliarTotal: 1,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 1,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: "SIN_DANO",
      integrantes: [{ id: "int-1", sexo: "M", edad: 35 }],
    }],
    contactoObligatorio: true,
    onChange: (fams) => { cambioFibe = fams; },
  }));
  const btnQuitarDisabled = screen.getByRole("button", { name: /Quitar integrante #1 Familia #1/i }).disabled;
  fireEvent.change(screen.getByLabelText(/Edad integrante #1 Familia #1/i), { target: { value: "" } });
  const llamoOnChangeConVacio = cambioFibe !== null;
  cleanup();

  console.log(JSON.stringify({
    retestBug02: {
      sync505Nucleo: sync505.nucleoFamiliarTotal,
      sync505IntegrantesLen: sync505.integrantes.length,
      parsed505Ok: parsed505.success,
      parsedDesyncOk: parsedDesync.success,
      cohDesyncError: cohDesync.nucleoFamiliarTotal,
    },
    retestBug01Fallback: {
      nucleo: reportesFallback[0]?.evaluacion?.familias?.[0]?.nucleoFamiliarTotal,
      integrantesLen: reportesFallback[0]?.evaluacion?.familias?.[0]?.integrantes?.length,
      nnaLen: reportesFallback[0]?.evaluacion?.familias?.[0]?.integrantes?.filter(i => i.edad < 18).length,
    },
    retestBug03Sanitizacion: repCierreNormalizado?.familias?.[0],
    retestDom: {
      nucleoTrasFibe,
      sexosVisiblesTrasFibe,
      btnQuitarDisabled,
      llamoOnChangeConVacio,
    },
  }, null, 2));
})();
'
```

Salida JSON real observada en Re-Test (`15/12/2026 22:23`):

```json
{
  "retestBug02": {
    "sync505Nucleo": 500,
    "sync505IntegrantesLen": 500,
    "parsed505Ok": true,
    "parsedDesyncOk": false,
    "cohDesyncError": "El total de integrantes debe coincidir con el listado desglosado."
  },
  "retestBug01Fallback": {
    "nucleo": 4,
    "integrantesLen": 4,
    "nnaLen": 1
  },
  "retestBug03Sanitizacion": {
    "id": "fam-1",
    "referencia": "",
    "nucleoFamiliarTotal": 1,
    "cantidadNinos": 0,
    "cantidadAdultosMayores": 0,
    "personasDiscapacitadas": 0,
    "personasElectrodependientes": 0,
    "mascotasAfectadas": 0,
    "nivelCompromisoVivienda": "SIN_DANO",
    "contactoNombre": "",
    "contactoTelefono": "",
    "contactoRut": "",
    "integrantes": [
      {
        "id": "int-2",
        "sexo": "H",
        "edad": 28
      }
    ]
  },
  "retestDom": {
    "nucleoTrasFibe": "4",
    "sexosVisiblesTrasFibe": 4,
    "btnQuitarDisabled": true,
    "llamoOnChangeConVacio": false
  }
}
```

### 5.3 Verificación Estática, Compilación y Estado de Integración Gitflow (Re-Test)

```bash
npx tsc --noEmit
npm run lint
npm run build
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "\bany\b" src/components/misiones/FamiliasTerrenoSection.tsx src/lib/validations/prioridad.ts src/services/prioridadService.ts src/services/reporteVerificacionService.ts src/types/offline.ts || echo "OK: sin any en H46"
rg -n "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" src/components/misiones/FamiliasTerrenoSection* src/lib/validations/prioridad.ts src/services/prioridadService.ts src/services/reporteVerificacionService.ts src/types/offline.ts || echo "EMOJI_CHECK_DONE hits=0"
git merge-tree --write-tree HEAD origin/develop && git rev-list --left-right --count origin/develop...HEAD
```

Salidas observadas en Re-Test (`15/12/2026 22:22 - 22:24`):

- `npx tsc --noEmit`: `exit code 0`
- `npm run lint`: `exit code 0` (`0` errores, `0` advertencias)
- `npm run build`: `exit code 0` (`Compiled successfully in 13.8s`, `Finished TypeScript in 17.2s`, `Generating static pages using 11 workers (8/8) in 2.5s`, rutas `/`, `/_not-found`, `/cuadrilla/misiones`, `/cuadrilla/misiones/[id]`, `/login`, `/manifest.webmanifest`, `/patrulla/misiones`, `/patrulla/misiones/[id]`, `/perfil`)
- `OK: sin Google Fonts`
- `OK: sin any en H46`
- `EMOJI_CHECK_DONE hits=0`
- `git merge-tree --write-tree HEAD origin/develop` -> `57fa7cb2b1cde679a0ac62b98fa4b9ae831ef198` (`0` conflictos) y `git rev-list --left-right --count origin/develop...HEAD` -> `0	3`

### 5.4 Verificación HTTP en Vivo sobre `sgrai-pwa` (`http://127.0.0.1:3003`) y Contrato RBAC en `sgrai-api` (`http://localhost:3001`)

Iniciar el servidor compilado en el puerto `3003`:

```bash
npx next start -p 3003
```

1. **Acceso sin cookie a `/terreno/patrulla/misiones` (esperado `307 Temporary Redirect`):**

```bash
curl -i -sS http://127.0.0.1:3003/terreno/patrulla/misiones
```

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones
Date: Wed, 16 Dec 2026 01:24:40 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

2. **Acceso con cookie JWT de rol `SUPERVISOR` a `/terreno/patrulla/misiones` (esperado rechazo `307` por `proxy.ts`):**

```bash
SUP_TOKEN=$(node -e '
const hdr = Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");
const pld = Buffer.from(JSON.stringify({sub:"00000000-0000-4000-8000-000000000010",rolCodigo:"SUPERVISOR",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url");
console.log(hdr + "." + pld + ".sig");
')
curl -i -sS -H "Cookie: sgrai_auth_token=$SUP_TOKEN" http://127.0.0.1:3003/terreno/patrulla/misiones
```

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?motivo=rol_no_terreno&returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones
Date: Wed, 16 Dec 2026 01:24:40 GMT
```

3. **Acceso con cookie JWT de rol `PATRULLA_VERIFICADORA` a `/terreno/patrulla/misiones` (`200 OK`) y verificación de inexistencia de `/terreno/gestion/reportes` (`404 Not Found`):**

```bash
PAT_TOKEN=$(node -e '
const hdr = Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");
const pld = Buffer.from(JSON.stringify({sub:"d1000000-0000-4000-8000-000000000001",rolCodigo:"PATRULLA_VERIFICADORA",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url");
console.log(hdr + "." + pld + ".sig");
')
curl -i -sS -H "Cookie: sgrai_auth_token=$PAT_TOKEN" http://127.0.0.1:3003/terreno/patrulla/misiones
curl -i -sS -H "Cookie: sgrai_auth_token=$PAT_TOKEN" http://127.0.0.1:3003/terreno/gestion/reportes
```

```http
HTTP/1.1 200 OK
x-nextjs-cache: HIT
x-nextjs-prerender: 1
x-nextjs-stale-time: 300
```

```http
HTTP/1.1 404 Not Found
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
```

4. **Verificación de Service Worker y Web App Manifest:**

```bash
curl -i -sS http://127.0.0.1:3003/terreno/sw.js
curl -i -sS http://127.0.0.1:3003/terreno/manifest.webmanifest
```

```http
HTTP/1.1 200 OK
Content-Type: application/javascript; charset=utf-8
Service-Worker-Allowed: /terreno
Cache-Control: no-cache, no-store, must-revalidate
X-Content-Type-Options: nosniff
```

```http
HTTP/1.1 200 OK
cache-control: public, max-age=0, must-revalidate
content-type: application/manifest+json
Date: Wed, 16 Dec 2026 01:24:40 GMT
```

5. **Verificación de aislamiento RBAC contra `sgrai-api` (`http://localhost:3001`) ejecutada en auditoría inicial:**

```bash
TOKEN_PAT=$(curl -sS -X POST http://localhost:3001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"pedro.patrulla@valdivia.cl","password":"Valdivia2026!"}' | jq -r '.data.token')

curl -i -sS -H "Authorization: Bearer $TOKEN_PAT" http://localhost:3001/api/misiones
curl -i -sS -H "Authorization: Bearer $TOKEN_PAT" \
  "http://localhost:3001/api/reportes/senapred/alfa37g?eventoAtpId=46000000-0000-4000-8000-000000000001"
```

```json
{
  "loginPatrullaStatus": 200,
  "loginSupStatus": 200,
  "misionesStatus": 200,
  "misionesTotal": 20,
  "rbacPatrullaSenapred": {
    "status": 403,
    "body": {
      "message": "No cuenta con el permiso requerido: reportes:senapred:exportar"
    }
  },
  "borradorSupervisorStatus": 200
}
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (HU-[46]) | Repositorio Responsable | Cobertura Verificada en `sgrai-pwa` | Estado | Referencia |
|---|---|---|---|---|
| **CA-1:** Formulario `'Informe Alfa (SENAPRED)'` en `/gestion/reportes` del Supervisor | `sgrai-web` (`SUPERVISOR`) | Excluido de `sgrai-pwa` conforme a `AGENTS.md §1`; verificados bloqueo `307` a `SUPERVISOR` y `404` en `/terreno/gestion/reportes`. | Aprobado (Aislamiento PWA) | `CP-H46-PWA-07` |
| **CA-2:** Filtros de Período (desde/hasta), Delegación municipal y Evento ATP asociado | `sgrai-web` / `sgrai-api` | Fuera de alcance del cliente de terreno; contratos OpenAPI sincronizados en `src/types/api-generated.d.ts`. | Aprobado (Contrato sincronizado) | `CP-H46-PWA-06`, `CP-H46-PWA-07` |
| **CA-3:** Llamada a `GET /api/reportes/senapred/alfa37g` y descarga formal Alfa 37G (PDF / CSV) | `sgrai-web` / `sgrai-api` | No invocado desde `sgrai-pwa`; verificación de frontera RBAC confirma `403` si un operador de patrulla intenta acceder al endpoint. | Aprobado (Aislamiento PWA) | `CP-H46-PWA-06`, `CP-H46-PWA-07` |
| **CA-4:** Consolidación de eventos, catastro de personas/familias, daño habitacional y recursos | `sgrai-api` + `sgrai-pwa` (captura en terreno de desglose sexo/edad `H`/`M` y `NNA`/`Adultas` en `familias[].integrantes`) | Despliegue inmediato al activar FIBE / hidratar fallback, protección de fila mínima/vulnerabilidades, tope homologado a `500`, validación cruzada Zod/UI, edición vaciable de edad y normalización segura al hidratar verificados en Re-Test. | **Aprobado en Re-Test (PWA)** | `CP-H46-PWA-01..05`, `BUG-H46-PWA-01..04` |
| **CA-5:** Registro de auditoría de exportación (usuario, fecha/hora, filtros) | `sgrai-api` | Persistencia centralizada en backend; `sgrai-pwa` preserva autoría del reporte en terreno (`evaluador`). | Fuera de alcance local | `CP-H46-PWA-05`, `CP-H46-PWA-07` |
| **CA-6:** Requerimiento de permiso RBAC `reportes:senapred:exportar` (`SUPERVISOR`) | `sgrai-api` | Verificado rechazo HTTP `403` con mensaje `No cuenta con el permiso requerido: reportes:senapred:exportar` para `PATRULLA_VERIFICADORA` y aislamiento de rol en `src/proxy.ts`. | Aprobado (Aislamiento / RBAC) | `CP-H46-PWA-07` |
| **Estándares `AGENTS.md`:** Ergonomía `48px`, Flat UI `0px`, Noto Sans local, `0` emojis, OpenAPI estricto, pruebas y manuales | `sgrai-pwa` | `84/84` suites (`589/589` tests), `tsc`/`lint`/`build` limpios, `0` emojis, `0` `next/font/google`, tipos derivados en `offline.ts` y manuales H38/H39, `contratos-terreno.md` y matriz QA actualizados. | **Aprobado en Re-Test (PWA)** | `CP-H46-PWA-06`, `CP-H46-PWA-08..10`, `BUG-H46-PWA-03`, `BUG-H46-PWA-04` |
