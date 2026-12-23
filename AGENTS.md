# AGENTS.md — `sgrai-pwa` (`web-app/`)

Este archivo define el contexto arquitectónico, las reglas de ergonomía de terreno y las directrices operativas para cualquier asistente de IA que trabaje sobre `sgrai-pwa` (`sgrai-pwa@0.1.0`), la **aplicación móvil de terreno (PWA)** del Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) de la Dirección de Gestión de Riesgos de Desastres (DGRD) de la Ilustre Municipalidad de Valdivia.

---

## 1. Rol, Alcance y Rutas del Repositorio

`sgrai-pwa` (`web-app/`) opera bajo `basePath: "/terreno"` en el puerto `:7001` y cubre **exclusivamente** estos dos roles operativos en terreno:

1. **Patrulla Verificadora:** Notificación de misión (H35), aceptación/rechazo motivado (H36, H69), reclasificación tipológica en terreno (H37), evaluación/ajuste fundado de prioridad (H38), reporte de situación o dictamen `NO_ABORDABLE` (H39) y telemetría GPS (H70).
2. **Delegado de Cuadrilla:** Aceptación/rechazo motivado de misiones pesadas (H40, H41), reporte de llegada con GPS (H42), carga de evidencia multimedia (H43), solicitud de apoyos (H44), cierre técnico final con insumos consumidos (H68) y telemetría GPS (H70).

> **Exclusiones:** Informante ciudadano, Call Center, Centro de Mando (Encargado), Supervisor, Administrador y Asistente Social pertenecen a `sgrai-web` (`../web/`). Toda regla de negocio canónica reside en `sgrai-api` (`../api/`).

### Rutas Actuales (`src/app/`, servidas bajo `/terreno`)

- `(auth)/login` — Autenticación de personal de terreno (H59).
- `(terreno)/` — Bandeja / inicio operativo según rol.
- `(terreno)/perfil` — Datos de sesión y unidad operativa asignada.
- `(terreno)/patrulla/misiones` y `(terreno)/patrulla/misiones/[id]` — Flujo completo de Patrulla Verificadora.
- `(terreno)/cuadrilla/misiones` y `(terreno)/cuadrilla/misiones/[id]` — Flujo completo de Delegado de Cuadrilla.

---

## 2. Stack Tecnológico y Estructura Interna

- **Framework:** Next.js `16.5.3` (React 19, App Router, `basePath: "/terreno"`, `output: "standalone"`, `agentRules: false`, build `--webpack`) y TypeScript estricto (**prohibido `any`**).
- **Proxy y Rewrites:** `src/proxy.ts` y `next.config.ts` (rewrites `/api/:path*` y `/uploads/:path*` hacia `apiBackendUrl`, cabeceras CSP y `Service-Worker-Allowed: /terreno`).
- **Offline-First:** IndexedDB tipado con `idb` (`outbox` para encolar y sincronizar mutaciones sin conexión).
- **Hardware / Mapas / Tiempo Real:** Geolocation API, Media Capture API (con compresión en cliente), Leaflet y `socket.io-client` (`patrulla:{id}`, `cuadrilla:{id}`, telemetría `telemetria:posicion`).
- **Primitivas UI (`src/components/ui/`):** `Button`, `Chip`, `Heading`, `Input`, `SeccionDesplegable`, `Select`, `Textarea`, `Toast`.
- **Testing:** Vitest + React Testing Library (`src/test/`).

---

## 3. Ergonomía en Terreno y Diseño Plano Institucional

Ver especificaciones completas en [../docs/diseno/design-system-pwa.md](../docs/diseno/design-system-pwa.md) y [../docs/diseno/components-pwa.md](../docs/diseno/components-pwa.md):

- **Objetivos táctiles mínimos:** `min-height: 48px` para operación a una mano o con guantes.
- **Esquinas rectas obligatorias (`Flat UI`):** `--radius-none: 0px`, `--shadow-none: none`, sin degradados.
- **Iconografía:** Exclusivamente **`lucide-react`**. **Prohibido el uso de emojis** en la interfaz.
- **Barra de conectividad persistente (`<ConnectionStatusBadge />`):** `Sincronizado` (`#A0D0AD`), `Sin conexión / Trabajando offline` (`#3B3C43`), `Sincronizando (N pendientes)...` (`#2E7D6B`).
- **Paleta institucional (Manual de Marca 2021 + WCAG AA/AAA):** `--color-primary-teal: #2D5E6E`, `--color-primary-teal-dark: #1F4552`, `--color-accent-mint: #2E7D6B`, `--color-sage: #A0D0AD`, `--color-brand-coral: #F39772`, `--color-charcoal: #3B3C43`, `--color-charcoal-dark: #24252A`, `--color-bg-light: #ECEFF3`, `--color-danger: #D32F2F`, `--color-success: #2E7D32`, `--color-warning: #E65100`.
- **Tipografía y Marca:** **Plus Jakarta Sans** (encabezados) + **Noto Sans** (cuerpo/formularios) vía `next/font/local`; logotipo oficial vía `<MunicipalBrand />`, cabeceras `<SectionHeader />` y estados vacíos `<EmptyState />`.
- **Chips (`<Chip />`):** Sincronizado 1:1 con `sgrai-web` (`src/components/ui/Chip.tsx`, `src/lib/utils/chipVariants.ts`), Sentence Case, tamaños `md` (`24px`) y `sm` (`20px`).

---

## 4. Comunicación con `sgrai-api` y Comandos Esenciales

- **Autenticación:** Cookie `HttpOnly` aislada `sgrai_terreno_auth_token` + cabecera `X-Auth-Client: terreno` inyectada por `src/lib/api/client.ts` (`openapi-fetch`).
- **Contratos OpenAPI:** Tipos generados en `src/types/api-generated.d.ts` mediante `npm run api:generate` (apunta a `http://localhost:4001/openapi.json`). Prohibido escribir tipos de API a mano.
- **Validación en cola offline:** Todo payload persistido en IndexedDB debe validarse con Zod antes de encolarse.
- **Comandos clave (ejecutar dentro de `web-app/`):**
  ```bash
  npm run dev           # Servidor dev en :7001 (/terreno)
  npm run dev:https     # Servidor dev HTTPS (necesario para GPS/cámara en móvil)
  npm run api:generate  # Regenerar src/types/api-generated.d.ts
  npm test              # Suite Vitest
  npm run typecheck     # tsc --noEmit
  npm run lint          # ESLint
  npm run build         # next build --webpack
  ```

---

## 5. Reglas de Negocio Críticas para Terreno

1. **Liberación automática de Patrulla:** Al despachar cuadrilla pesada tras evaluación, la patrulla pasa a `DISPONIBLE`.
2. **Rechazo motivado estricto:** Justificación obligatoria ($\ge 5$ caracteres) para rechazar misiones.
3. **Dictamen `NO_ABORDABLE` (H39):** Justificación $\ge 15$ caracteres; cierra misión y libera patrulla.
4. **Prioridad fundada (H38):** Ajustar prioridad preliminar requiere justificación $\ge 5$ caracteres.
5. **Exclusión de DIDECO:** Asistencia social exclusivamente vía Ficha FIBE por la DGRD.

---

## 6. Referencias a Documentación (`sgrai-docs`)

- **Arquitectura PWA:** [../docs/arquitectura/architecture-pwa.md](../docs/arquitectura/architecture-pwa.md)
- **Contratos API de terreno:** [../docs/api/contratos-terreno.md](../docs/api/contratos-terreno.md) · [../docs/ciberseguridad/AUTENTICACION_Y_CLIENTES.md](../docs/ciberseguridad/AUTENTICACION_Y_CLIENTES.md)
- **Diseño y Componentes:** [../docs/diseno/design-system-pwa.md](../docs/diseno/design-system-pwa.md) · [../docs/diseno/components-pwa.md](../docs/diseno/components-pwa.md)
- **Manuales y QA Terreno:** [../docs/manuales/README.md](../docs/manuales/README.md) · [../docs/qa/matriz-pruebas-terreno.md](../docs/qa/matriz-pruebas-terreno.md) · [../docs/qa/registro-defectos-pwa.md](../docs/qa/registro-defectos-pwa.md)

> Cada manual en `../docs/manuales/pwa/` (`H<numero>-<slug-corto>.md`) debe incluir obligatoriamente las secciones **Comportamiento sin conexión** y **Permisos del dispositivo** (GPS/Cámara).

### Estándar de Visualización UI (Prohibido Enums Crudos y Ejemplos de RUT)

- **Nunca** mostrar valores crudos de enums o códigos internos (`DISPONIBLE`, `EN_MISION`, `cuadrante.codigo`, etc.) en la interfaz, tooltips o notificaciones; usar siempre etiquetas legibles en español institucional.
- En inputs de RUT, formatear en vivo con puntos y guion (`formatearRutEnVivo` / `formatearIdentificadorLoginEnVivo`), enviar `XXXXXXXX-Y` a la API, y usar únicamente ejemplos estándar (`12.345.678-5`, nunca `1-9`).

---

## 7. Build y Fuentes (Incidente Documentado)

### Prohibido `next/font/google`

**Nunca** importar `next/font/google` en este repositorio: los builds Docker/CI sin acceso a Internet fallan en el loader de Google Fonts. Usa obligatoriamente `next/font/local` desde `src/fonts/noto-sans/` con la variable `--font-noto-sans` (`eslint.config.mjs` bloquea `next/font/google` mediante `no-restricted-imports`).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
