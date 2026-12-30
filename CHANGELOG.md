# Historial de Cambios (`sgrai-pwa`)

Todas las modificaciones relevantes de `web-app/` (`sgrai-pwa`) se registran bajo el formato [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/).

## [0.2.0] - 2026-12-19
### Seguridad y Correcciones
- Adaptación al nuevo contrato de `POST /api/seguridad/login` sin exposición de `token` en JSON para flujos de navegador (cookie `HttpOnly` `sgrai_auth_token`).
- Corrección de regresión en `useTerrenoSocket`, `useTelemetry` y `terrenoSocket.ts` para operar Socket.IO con `withCredentials: true` sin exigir `token` en memoria.
- Purga inmediata de IndexedDB (`limpiarAlmacenamientoOffline`) junto con almacenamiento sensible/SW ante respuestas `401` o cierre de sesión.
- Endurecimiento de CSP en `next.config.ts` y restricción del simulador de misiones a entornos no productivos.
- Actualización de `vitest@^4.1.12` (0 vulnerabilidades en `npm audit`) e incorporación de `npm run typecheck` en CI.

### Documentación
- Centralización de manuales, arquitectura, diseño y casos de prueba QA hacia `sgrai-docs` (`docs/`).
