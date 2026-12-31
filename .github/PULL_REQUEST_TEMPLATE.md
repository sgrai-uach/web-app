## Resumen del Cambio
- Historia de Usuario / Ticket / Control PCG:
- Alcance (flujos de terreno / offline afectados):

## Checklist de Seguridad y Calidad (`PCG-CIB-001`)
- [ ] Sin XSS en mapas Leaflet / `L.divIcon` ni spoofing en parámetros URL.
- [ ] Aislamiento `ownerUserId` y TTL en IndexedDB preservados; purga completa en logout/401.
- [ ] Sin `next/font/google` ni dependencias externas en runtime.
- [ ] Pruebas unitarias y de regresión ejecutadas (`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`).
- [ ] Commits firmados con GPG (`git commit -S`).
