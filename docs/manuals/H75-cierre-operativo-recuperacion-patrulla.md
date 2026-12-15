# Manual de Usuario — H75: Seguimiento y Conclusión de Misión de Recuperación (Patrulla Verificadora)

## 1. Propósito

Este manual describe cómo el personal de **Patrulla Verificadora** visualiza en `sgrai-pwa` las misiones de tipo **Recuperación operativa** (`RECUPERACION`) y cómo se refleja automáticamente su conclusión formal cuando el **Encargado** decreta el cierre del operativo desde el Centro de Mando (`sgrai-web`).

> **Nota de rol:** El decreto de conclusión formal del operativo de recuperación y la devolución de insumos al inventario pertenecen exclusivamente al Centro de Mando (`sgrai-web`). La patrulla visualiza el estado operativo en terreno y queda disponible automáticamente al cerrarse el evento.

---

## 2. Flujo Operativo en Terreno

1. **Bandeja de Misiones (`/patrulla/misiones`):**
   - Las misiones de recuperación asignadas a la patrulla aparecen identificadas con el chip **Recuperación operativa** junto al código del evento y su prioridad.
2. **Aceptación de Misión (si se encuentra `Despachada`):**
   - Al ingresar al detalle (`/patrulla/misiones/[id]`), presione **Aceptar Misión** para confirmar salida a terreno.
3. **Ejecución en Terreno (`En curso`) y Reporte de Término de la Patrulla:**
   - El detalle muestra la tarjeta **Cierre de Operativo en Terreno** (`RecuperacionReporteCierreCard`), sujeta al permiso RBAC `reportes:crear`.
   - La patrulla ingresa un **resumen de cierre** (mínimo 10 caracteres) y declara la **cantidad consumida** de cada recurso asignado (permitiendo editar libremente o dejar en `0`).
   - Los **activos individuales** (`esIndividual: true`, como vehículos o maquinaria) quedan bloqueados en consumo `0` con la etiqueta **Activo individual (se reintegra íntegro)**, ya que no se consumen.
   - Al confirmar en el modal, se envía `POST /api/misiones/{id}/reportar-cierre-recuperacion` (o se encola offline en IndexedDB como `REPORTAR_CIERRE_RECUPERACION`). Mientras el Encargado no confirme el cierre formal, se muestra **Reporte de cierre enviado desde terreno · Pendiente de confirmación**.
   - No se despliegan formularios de triage de incidentes (`tipología`, `prioridad` o `reporte de verificación`).
4. **Conclusión Formal (`Finalizada` / `COMPLETADA`):**
   - Cuando el Encargado declara concluido el operativo en `sgrai-web`, `sgrai-api` emite los eventos en tiempo real `mision:actualizada` (`COMPLETADA`), `patrulla:actualizada` y `recuperacion:actualizada` hacia la sala `patrulla:<id>`.
   - La PWA actualiza automáticamente:
     - El estado de la misión a **Finalizada** (`COMPLETADA`).
     - La tarjeta de resumen **Operativo de recuperación concluido**, confirmando que la patrulla quedó **Disponible para nueva asignación** (si no mantiene otra misión activa).
     - Una notificación tipo *toast* informando la conclusión del operativo.
     - Los contadores y la tarjeta **Misiones en atención** en la pantalla de inicio.

---

## 3. Comportamiento sin conexión

- **Visualización en caché local (IndexedDB):** Si la patrulla pierde cobertura celular mientras consulta una misión de recuperación, `sgrai-pwa` mantiene visibles la ficha de misión, su ubicación y el estado operativo guardado localmente.
- **Indicador persistente de red:** La barra superior (`ConnectionStatusBadge`) muestra **Sin conexión / Trabajando offline** (`#3B3F45`).
- **Reconciliación automática al reconectar:** Si el Encargado concluye el operativo mientras la patrulla está desconectada, al restablecerse la conexión celular o regresar a primer plano la aplicación, `sgrai-pwa` sincroniza `GET /api/misiones` / `GET /api/misiones/{id}`, actualiza la misión a **Finalizada** y refleja la disponibilidad de la patrulla.
- **Cola local en aceptación y reporte de cierre:** Si la patrulla acepta una misión `DESPACHADA` o envía el reporte de cierre sin conexión, la acción se encola en IndexedDB (`ACEPTAR_MISION` o `REPORTAR_CIERRE_RECUPERACION`) y se sincroniza automáticamente en orden al recuperar señal. Si el servidor rechaza un reporte encolado (ej. `409 Conflict` porque el Encargado ya cerró el operativo), la PWA revierte el estado optimista local, recarga el estado real y emite una alerta `sgrai:sync-error`.

---

## 4. Permisos del dispositivo

- **Ubicación / GPS (Geolocation API):**
  - Se utiliza de forma no bloqueante al aceptar la misión (`Aceptar Misión`), al enviar el reporte de cierre en terreno (`reportarCierreRecuperacionTerreno` para adjuntar coordenadas GPS opcionales al hito de cierre) y para telemetría operativa mientras la misión está `EN_CURSO`.
  - Para autorizarlo en dispositivos móviles (Android / iOS):
    1. Al aparecer el diálogo del navegador *"¿Permitir que el sitio acceda a tu ubicación?"*, seleccione **Permitir mientras se usa la app**.
    2. Si fue denegado previamente, toque el icono de candado/ajustes junto a la barra de direcciones, ingrese a **Permisos > Ubicación** y cámbielo a **Permitir**.
- **Cámara:** No requerida para el seguimiento y reporte de cierre de misiones de recuperación en `sgrai-pwa`.
