# Contratos de API para Módulos de Terreno (PWA)

Este documento detalla los contratos HTTP y WebSocket consumidos por la aplicación de terreno (`sgrai-pwa`) desde el backend `sgrai-api`.

Todos los tipos TypeScript de estos endpoints se derivan estrictamente de [`src/types/api-generated.d.ts`](../../src/types/api-generated.d.ts).

---

## 1. Módulo de Autenticación y Perfil de Usuario

### 1.1 Inicio de Sesión de Funcionario de Terreno
- **Historia:** H59
- **Método:** `POST`
- **Ruta:** `/api/seguridad/login`
- **Autenticación requerida:** No (Ruta pública perimetral)
- **Headers:** `Content-Type: application/json`

#### Request Body
```json
{
  "identificador": "11.111.111-1", // RUT formateado o email institucional
  "password": "Password123!"
}
```

#### Response Exitosa (200 OK)
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiraEn": "2026-10-28T00:00:00Z",
  "usuario": {
    "id": "c1f7a8b9-4d2e-4f3a-9e1b-2c3d4e5f6a7b",
    "rut": "11.111.111-1",
    "nombre": "Juan Silva",
    "email": "jsilva@valdivia.cl",
    "rolId": "rol-patrulla-01",
    "rolNombre": "Patrulla Verificadora",
    "rolCodigo": "PATRULLA_VERIFICADORA", // Restricción PWA: PATRULLA_VERIFICADORA o DELEGADO_CUADRILLA
    "delegacionId": "del-01",
    "delegacionNombre": "Valdivia Norte",
    "permisos": [
      "misiones:terreno:verificar",
      "misiones:terreno:reportar"
    ]
  }
}
```

#### Regla RBAC en Cliente:
Si `usuario.rolCodigo` no es `PATRULLA_VERIFICADORA` ni `DELEGADO_CUADRILLA`, el cliente PWA rechaza la sesión con código de error `403 FORBIDDEN` y mensaje explícito:
> *"Acceso restringido: Esta aplicación móvil está reservada exclusivamente para Patrulla Verificadora y Delegado de Cuadrilla."*

---

### 1.2 Consulta de Usuario Activo en Sesión
- **Historia:** H66
- **Método:** `GET`
- **Ruta:** `/api/seguridad/usuario-activo`
- **Autenticación requerida:** Sí (`Authorization: Bearer <token>`)

#### Response Exitosa (200 OK)
Retorna la entidad `UsuarioSesion` descrita en el login.

---

## 2. Endpoints Operativos de Terreno

| Método | Endpoint | Historia | Rol Permitido | Propósito |
|---|---|---|---|---|
| `POST` | `/api/misiones/{id}/aceptar` | H36, H40 | `PATRULLA_VERIFICADORA`, `DELEGADO_CUADRILLA` | Pasa misión a estado `EN_CURSO`. |
| `POST` | `/api/misiones/{id}/rechazar` | H41, H69 | `PATRULLA_VERIFICADORA`, `DELEGADO_CUADRILLA` | Rechazo motivado con justificación obligatoria ($\ge 5$ caracteres). |
| `POST` | `/api/misiones/{id}/llegada` | H42 | `DELEGADO_CUADRILLA` | Registro de arribo con coordenadas GPS (`latitud`, `longitud`, `observaciones?`). |
| `PATCH` | `/api/incidentes/{id}/tipologia` | H37 | `PATRULLA_VERIFICADORA` | Reclasificación de tipología en terreno desde catálogo oficial. |
| `PATCH` | `/api/incidentes/{id}/prioridad` | H38 | `PATRULLA_VERIFICADORA` | Ajuste fundado de prioridad con justificación ante discrepancia ($\ge 5$ caracteres). |
| `POST` | `/api/misiones/{id}/reporte` | H39 | `PATRULLA_VERIFICADORA` | Informe técnico o dictamen `NO_ABORDABLE` ($\ge 15$ caracteres). |
| `POST` | `/api/evidencia/adjuntos` | H43 | `DELEGADO_CUADRILLA` | Carga multipart de fotografías y archivos comprimidos. |
| `POST` | `/api/misiones/{id}/apoyo` | H44 | `DELEGADO_CUADRILLA` | Solicitud estructurada de recursos o personal adicional. |
| `POST` | `/api/misiones/{id}/cerrar` | H68 | `DELEGADO_CUADRILLA` | Cierre de faena con detalle de materiales consumidos. |

---

### 2.1 Confirmar y Aceptar Misión Asignada por Patrulla Verificadora (H36)
- **Historia:** H36
- **Método:** `POST`
- **Ruta:** `/api/misiones/{id}/aceptar`
- **Permiso RBAC requerido:** `misiones:terreno:verificar`
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

#### Request Body (Opcional — timeout GPS no bloqueante de 5 segundos)
```json
{
  "latitud": -39.819588,
  "longitud": -73.245209
}
```
> Si el navegador móvil no cuenta con permisos de GPS o demora más de `5000 ms`, la PWA envía `{}` sin retrasar la confirmación de salida.

#### Response Exitosa (200 OK)
```json
{
  "message": "Misión aceptada exitosamente. La patrulla se encuentra en trayecto para iniciar la evaluación.",
  "data": {
    "mision": {
      "id": "60000000-0000-4000-8000-000000000001",
      "codigo": "MIS-2026-0001",
      "titulo": "Verificación de Incidente INC-2026-0001",
      "descripcion": "Evaluar caída de árbol",
      "tipoMision": "VERIFICACION",
      "estado": "EN_CURSO",
      "prioridad": "ALTA",
      "incidenteId": "a0000000-0000-4000-8000-000000000001",
      "patrullaId": "f1000000-0000-4000-8000-000000000001",
      "fechaInicio": "2026-11-01T21:00:00.000Z",
      "actualizadoEn": "2026-11-01T21:00:00.000Z"
    },
    "patrulla": {
      "id": "f1000000-0000-4000-8000-000000000001",
      "nombre": "Patrulla Rápida Costa-1",
      "estado": "EN_VERIFICACION"
    },
    "incidente": {
      "id": "a0000000-0000-4000-8000-000000000001",
      "codigo": "INC-2026-0001",
      "estado": "VERIFICANDO"
    },
    "hito": {
      "id": "70000000-0000-4000-8000-000000000001",
      "misionId": "60000000-0000-4000-8000-000000000001",
      "hito": "MISION_ACEPTADA",
      "descripcion": "Misión Aceptada por Patrulla",
      "registradoPorId": "00000000-0000-4000-8000-000000000004",
      "latitud": -39.819588,
      "longitud": -73.245209,
      "creadoEn": "2026-11-01T21:00:00.000Z"
    }
  }
}
```

#### Idempotencia y Cola Offline (`409 Conflict`)
- Si el dispositivo acepta la misión sin señal, la PWA actualiza localmente el estado a `EN_CURSO` y encola `ACEPTAR_MISION` en IndexedDB (`outbox`).
- Si al sincronizar la cola el servidor responde `409 Conflict` porque la misión ya estaba en `EN_CURSO`, el cliente descarta la tarea de la cola y mantiene la vista en **"En Trayecto / Evaluación"** sin error bloqueante.

---

### 2.1.b Confirmar y Aceptar Asignación de Incidente por Delegado de Cuadrilla (H40)
- **Historia:** H40
- **Método:** `POST`
- **Ruta:** `/api/misiones/{id}/aceptar`
- **Permiso RBAC requerido:** `misiones:terreno:ejecutar`
- **Tipo de misión:** `ATENCION_CUADRILLA`
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

#### Request Body (Opcional — timeout GPS no bloqueante de 5 segundos)
```json
{
  "latitud": -39.819588,
  "longitud": -73.245209
}
```
> Si el dispositivo no cuenta con coordenadas GPS o supera los `5000 ms`, la PWA envía `{}` para no retrasar el despliegue.

#### Response Exitosa (200 OK)
```json
{
  "message": "Asignación de misión aceptada exitosamente. La cuadrilla inicia el desplazamiento y asume la atención del incidente.",
  "data": {
    "mision": {
      "id": "70000000-0000-4000-8000-000000000001",
      "codigo": "MIS-2026-0005",
      "titulo": "Atención táctica - Incidente INC-2026-0001",
      "descripcion": "Despeje de árbol caído sobre calzada",
      "tipoMision": "ATENCION_CUADRILLA",
      "estado": "EN_CURSO",
      "prioridad": "ALTA",
      "incidenteId": "30000000-0000-4000-8000-000000000001",
      "patrullaId": null,
      "cuadrillaId": "50000000-0000-4000-8000-000000000001",
      "fechaInicio": "2026-11-22T14:00:00.000Z",
      "actualizadoEn": "2026-11-22T14:00:00.000Z"
    },
    "cuadrilla": {
      "id": "50000000-0000-4000-8000-000000000001",
      "nombre": "Cuadrilla Vías y Canales 1",
      "estado": "EN_MISION",
      "delegacionId": "30000000-0000-4000-8000-000000000002"
    },
    "patrulla": null,
    "incidente": {
      "id": "30000000-0000-4000-8000-000000000001",
      "codigo": "INC-2026-0001",
      "estado": "EN_ATENCION",
      "prioridad": "ALTA"
    },
    "hito": {
      "id": "80000000-0000-4000-8000-000000000010",
      "misionId": "70000000-0000-4000-8000-000000000001",
      "hito": "MISION_ACEPTADA",
      "descripcion": "Asignación Aceptada por Cuadrilla",
      "registradoPorId": "d0000000-0000-4000-8000-000000000001",
      "latitud": -39.819588,
      "longitud": -73.245209,
      "creadoEn": "2026-11-22T14:00:00.000Z"
    }
  }
}
```

#### Eventos WebSocket Emitidos y Cola Offline
- Al ejecutarse la transacción atómica en `sgrai-api`, se emiten `mision:actualizada`, `incidente:actualizado` (incidente en `EN_ATENCION`) y `cuadrilla:actualizada` hacia el Centro de Mando (`sgrai-web`) y la sala operativa de la unidad.
- En ausencia de señal, la PWA persiste la misión optimista (`EN_CURSO`, `EN_MISION`, `EN_ATENCION`) en IndexedDB y encola `ACEPTAR_MISION` en `outbox` manejando de forma idempotente respuestas `409 Conflict` con estado `EN_CURSO`.

---

### 2.2 Rechazo Motivado de Misión en Terreno (H41, H69)
- **Historia:** H41, H69
- **Método:** `POST`
- **Ruta:** `/api/misiones/{id}/rechazar`
- **Permiso RBAC requerido:** `misiones:terreno:verificar` (Patrulla Verificadora) / `misiones:terreno:ejecutar` (Delegado de Cuadrilla)
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

#### Request Body
```json
{
  "justificacion_rechazo": "Desperfecto mecánico severo en vehículo de traslado.",
  "latitud": -39.819588,
  "longitud": -73.245209
}
```

> **Regla de Negocio Crítica §3.3:** La justificación es obligatoria y debe contar con un mínimo de **5 caracteres** útiles (y máximo **1000** tras remover espacios en blanco circundantes). Las coordenadas GPS son opcionales y no bloqueantes, pero si se informan deben incluir paridad (`latitud` y `longitud`).

#### Response Exitosa (200 OK)
```json
{
  "message": "Misión rechazada exitosamente. La cuadrilla ha vuelto a estado DISPONIBLE y el incidente ha retornado a VERIFICANDO para su reasignación.",
  "data": {
    "mision": {
      "id": "60000000-0000-4000-8000-000000000001",
      "codigo": "MIS-2026-0001",
      "tipoMision": "ATENCION_CUADRILLA",
      "estado": "RECHAZADA",
      "justificacionRechazo": "Desperfecto mecánico severo en vehículo de traslado.",
      "fechaCierre": "2026-11-01T21:05:00.000Z",
      "actualizadoEn": "2026-11-01T21:05:00.000Z"
    },
    "cuadrilla": {
      "id": "50000000-0000-4000-8000-000000000001",
      "nombre": "Cuadrilla Vías y Canales 1",
      "estado": "DISPONIBLE"
    },
    "incidente": {
      "id": "30000000-0000-4000-8000-000000000001",
      "codigo": "INC-2026-0001",
      "estado": "VERIFICANDO",
      "prioridad": "ALTA"
    }
  }
}
```

#### Códigos de Error HTTP
- `400 Bad Request`: Formato de carga inválido, body vacío, justificación menor a 5 caracteres o coordenadas GPS sin paridad (`VALIDATION_ERROR`).
- `401 Unauthorized`: Token de sesión ausente, inválido o expirado.
- `403 Forbidden`: Operador sin rol o sin permiso (`misiones:terreno:verificar` para patrulla o `misiones:terreno:ejecutar` para cuadrilla), o sin pertenencia a la unidad asignada.
- `404 Not Found`: Identificador de misión no registrado en el sistema.
- `409 Conflict`: La misión ya no se encuentra en estado `DESPACHADA` o `ASIGNADA`, el incidente asociado ya está en estado terminal (`RESUELTO` / `NO_ABORDABLE`) o no posee unidad compatible.

#### Efectos Colaterales en Tiempo Real (Socket.io)
Al procesar exitosamente el rechazo, el backend emite el evento `mision:rechazada` hacia `encargado`, `sala:encargados`, `supervisor` y la sala de la unidad (`cuadrilla:{id}` o `patrulla:{id}`):
```json
{
  "misionId": "60000000-0000-4000-8000-000000000001",
  "codigo": "MIS-2026-0001",
  "tipoMision": "ATENCION_CUADRILLA",
  "motivo": "Desperfecto mecánico severo en vehículo de traslado.",
  "justificacionRechazo": "Desperfecto mecánico severo en vehículo de traslado.",
  "cuadrillaId": "50000000-0000-4000-8000-000000000001",
  "cuadrillaNombre": "Cuadrilla Vías y Canales 1",
  "patrullaId": null,
  "patrullaNombre": null,
  "incidenteId": "30000000-0000-4000-8000-000000000001",
  "incidenteCodigo": "INC-2026-0001",
  "rechazadoPorId": "d0000000-0000-4000-8000-000000000001",
  "rechazadoEn": "2026-11-01T21:05:00.000Z"
}
```
Esto notifica de inmediato al Encargado del Centro de Mando en `sgrai-web` para reasignar la misión a otra unidad disponible.

#### Comportamiento Offline-First
- En caso de pérdida de señal o error de red, la PWA valida localmente con Zod (`rechazoMisionSchema`), persiste el estado `RECHAZADA` con `sincronizacionPendiente: true` en IndexedDB y almacena la mutación `RECHAZAR_MISION` en `outbox`.
- El badge de conectividad refleja de inmediato `1 pendiente` y el worker/hook `useConnectivity` reintenta la mutación al recuperar la conexión.

---

### 2.2.b Reporte de Llegada a Terreno por Delegado de Cuadrilla (H42)
- **Historia:** H42
- **Método:** `POST`
- **Ruta:** `/api/misiones/{id}/llegada`
- **Permiso RBAC requerido:** `misiones:terreno:ejecutar`
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

#### Request Body
```json
{
  "latitud": -39.81422,
  "longitud": -73.24591,
  "observaciones": "Equipo presente en el lugar, evaluando acceso con camión aljibe."
}
```
> El campo `observaciones` es opcional. Si el navegador móvil no logra obtener señal GPS (permiso denegado, timeout o fallo en frío), la PWA ofrece el flujo de contingencia usando las coordenadas originales de la misión.

#### Response Exitosa (`201 Created`)
```json
{
  "message": "Llegada a terreno reportada exitosamente.",
  "data": {
    "hitoId": "70000000-0000-4000-8000-000000000010",
    "misionId": "70000000-0000-4000-8000-000000000001",
    "codigoMision": "MIS-2026-001",
    "hito": "LLEGADA_TERRENO",
    "descripcion": "Llegada a terreno reportada.",
    "latitud": -39.81422,
    "longitud": -73.24591,
    "registradoEn": "2026-11-08T19:30:00.000Z",
    "registradoPor": {
      "id": "d0000000-0000-4000-8000-000000000001",
      "nombre": "Pedro Delegado"
    },
    "estadoMision": "EN_CURSO",
    "miembrosActualizados": 4
  }
}
```

#### Códigos de Error HTTP
- `400 Bad Request` / `422 Unprocessable Entity`: Coordenadas fuera de rango o misión sin cuadrilla asignada.
- `401 Unauthorized`: Token de sesión ausente, inválido o expirado.
- `403 Forbidden`: Usuario sin permiso `misiones:terreno:ejecutar` o no corresponde al delegado asignado.
- `404 Not Found`: Misión no encontrada.
- `409 Conflict`: Si el mensaje indica que la llegada ya fue reportada previamente, la PWA resuelve de forma idempotente; si corresponde a un estado incompatible (`COMPLETADA`, `CANCELADA`, `RECHAZADA`), sincroniza el detalle real y lanza `MisionServiceError`.

#### Evento en Tiempo Real y Comportamiento Offline-First
- Al registrarse el arribo en `sgrai-api`, se emite el evento WebSocket `mision:hito_registrado` hacia la línea de tiempo del Centro de Mando (`sgrai-web`).
- En modo sin conexión, la PWA valida con `llegadaMisionSchema`, persiste `fechaLlegada` con `sincronizacionPendiente: true` preservando `fechaInicio`, y encola `REPORTAR_LLEGADA` en IndexedDB (`outbox`) para sincronización automática al recuperar cobertura.

---

### 2.3 Adjuntar Evidencia Multimedia en Terreno (H43)
- **Historia:** H43
- **Método:** `POST`
- **Ruta:** `/api/evidencia/adjuntos`
- **Permiso RBAC requerido:** `reportes:crear`
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: multipart/form-data`

#### Request Body (`multipart/form-data`)
- `file` *(binary, obligatorio)*: Archivo de imagen (`image/jpeg`, `image/png`, `image/webp`), video (`video/mp4`, `video/webm`, `video/quicktime`) o documento (`application/pdf`), con peso máximo de `10 MB`.
- `incidente_id` *(string UUID, opcional)*: Identificador del incidente asociado.
- `reporte_terreno_id` *(string UUID, opcional)*: Identificador del reporte de terreno asociado.
> Al menos uno de `incidente_id` o `reporte_terreno_id` debe enviarse.

#### Response Exitosa (`201 Created`)
```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "nombreArchivo": "foto_terreno.webp",
  "url": "/uploads/evidencia/9f86d081884c7d659a2feaa0c55ad015.webp",
  "tipoMime": "image/webp",
  "tamanoBytes": 148200,
  "incidenteId": "22222222-2222-4222-8222-222222222222",
  "reporteTerrenoId": null,
  "creadoEn": "2026-11-17T19:00:00.000Z"
}
```
> El servidor optimiza imágenes a WebP y transcodifica videos a MP4 (720p, `faststart`), devolviendo `url`, `tipoMime` y `tamanoBytes` definitivos. El cliente actualiza el adjunto local con estos valores y consume `/uploads/evidencia/[filename]` con soporte `Accept-Ranges: bytes` (`206 Partial Content`).

#### Códigos de Error y Manejo Offline
- `400`: Faltan `incidente_id` / `reporte_terreno_id` o formato UUID inválido.
- `403`: Usuario sin permiso `reportes:crear`.
- `404`: Incidente o reporte de terreno no encontrado.
- `413`: Archivo supera los `10 MB`.
- `415`: Tipo MIME o firma binaria (*magic bytes*) no autorizada.
- Sin conexión o falla de red (`5xx`): La PWA valida con Zod, comprime imágenes en cliente ($\le 1280\text{px}$), encola `SUBIR_EVIDENCIA` en IndexedDB y sincroniza automáticamente vía `FormData` al recuperar conectividad.

---

### 2.4 Evaluar Terreno y Asignar/Modificar Prioridad del Incidente (H38)
- **Historia:** H38
- **Método:** `PATCH`
- **Ruta:** `/api/incidentes/{id}/prioridad` (y cálculo auxiliar en `POST /api/incidentes/{id}/prioridad/calcular`)
- **Permiso RBAC requerido:** `misiones:terreno:verificar`
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

#### Request Body (`PATCH /api/incidentes/{id}/prioridad`)
```json
{
  "prioridad": "CRITICA",
  "prioridadSugerida": "ALTA",
  "justificacionPrioridad": "Se constata riesgo eléctrico activo sobre acceso único de vivienda con adultos mayores.",
  "nucleoFamiliarTotal": 4,
  "cantidadNinos": 1,
  "cantidadAdultosMayores": 2,
  "personasDiscapacitadas": 0,
  "personasElectrodependientes": 0,
  "mascotasAfectadas": 1,
  "viviendasAfectadas": 1,
  "nivelCompromisoVivienda": "MODERADO",
  "riesgoElectrico": true,
  "riesgoEstructural": false,
  "riesgoQuimicoSanitario": false,
  "aislamientoVial": false,
  "requiereEvacuacion": false,
  "detallesAdicionales": "Se requiere coordinación con empresa eléctrica y cuadrilla de despeje.",
  "factoresGatillantes": [
    "Peligro eléctrico activo en terreno",
    "Adultos mayores afectados (2)"
  ],
  "versionReporte": 1,
  "misionId": "60000000-0000-4000-8000-000000000001"
}
```

#### Reglas de Validación y Versionado
- Cada familia en `familias[]` admite opcionalmente `integrantes?: Array<{ id?: string; sexo: "H" | "M"; edad: number; clasificacionSenapred?: ClasificacionAfectacionPersonaSenapred }>` (máximo `500` por familia, `edad` entero `0..120`). Cuando `integrantes.length > 0`, `integrantes.length` debe coincidir con `nucleoFamiliarTotal` y los subtotales etarios con `cantidadNinos` (`< 18`) y `cantidadAdultosMayores` (`>= 65`).
- Si `prioridad !== prioridadSugerida`, el campo `justificacionPrioridad` es obligatorio y debe tener al menos **5 caracteres**.
- Cada envío o rectificación incrementa `versionReporte` (`1`, `2`, `...`), registrando un reporte distinguible en el Centro de Mando (con datos de `evaluador` visibles para toda la patrulla) y emitiendo los eventos WebSocket `incidente:actualizado` y `mision:actualizada`.

---

### 2.5 Enviar Informe Técnico de Verificación y Cerrar Misión (H39)
- **Historia:** H39 (el dictamen `NO_ABORDABLE` cierra el incidente en terreno; la resolución formal `RESUELTO` desde `EN_ATENCION` corresponde a HU-86 en el Centro de Mando)
- **Método:** `POST`
- **Ruta:** `/api/misiones/{id}/reporte`
- **Permiso RBAC requerido:** `reportes:crear`
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

#### Request Body (`POST /api/misiones/{id}/reporte`)
```json
{
  "dictamen": "REQUIERE_CUADRILLA",
  "motivo_no_abordable": null,
  "resumen_tecnico": "Se constata obstrucción completa de sumidero y socavón en berma norte; requiere cuadrilla vial con motobomba.",
  "estado_terreno": "CRITICO",
  "personas_afectadas": 4,
  "danos_estimados": "Anegamiento de primer nivel en 2 viviendas y daño en cerco perimetral.",
  "observaciones": "Acceso despejado para camión aljibe por calle paralela.",
  "familias": [
    {
      "id": "fam-1",
      "nucleoFamiliarTotal": 2,
      "cantidadNinos": 1,
      "cantidadAdultosMayores": 0,
      "integrantes": [
        { "id": "int-1", "sexo": "M", "edad": 34 },
        { "id": "int-2", "sexo": "H", "edad": 10 }
      ]
    }
  ],
  "requiere_asistencia_social": true,
  "adjuntoIds": [],
  "adjuntos": [],
  "latitud": -39.819588,
  "longitud": -73.245209
}
```

#### Reglas de Validación y Transacción Atómica
- `dictamen`: obligatorio (`'REQUIERE_CUADRILLA'` o `'NO_ABORDABLE'`).
- `resumen_tecnico`: obligatorio, mínimo **10 caracteres**.
- `motivo_no_abordable`: obligatorio cuando `dictamen === 'NO_ABORDABLE'`, mínimo **15 caracteres**. Transiciona `incidente.estado = 'NO_ABORDABLE'` registrando `fecha_cierre` y motivo.
- `personas_afectadas`: entero `>= 0`, precargado automáticamente desde el último reporte de prioridad (HU-38) mediante `evaluaciones.personasAfectadasPrevias` / `reportesTerreno` y editable por la patrulla.
- `requiere_asistencia_social`: casilla Ficha FIBE (trasladada desde HU-38); si es `true`, marca `incidente.requiere_asistencia_social = true`.
- `adjuntoIds` / `adjuntos`: sección preparada para integración con evidencia fotográfica (HU-43).
- Al recibir `201 Created`, la misión pasa a `COMPLETADA` (`fecha_cierre`), la patrulla pasa a `DISPONIBLE` y se emiten los eventos WebSocket `mision:actualizada`, `incidente:actualizado` y `patrulla:actualizada` / `patrulla:liberada`, sincronizando el estado y autoría (`evaluador`) para todo el personal de la patrulla.

---

### 2.6 Cierre de Misión e Informe Técnico Final de Cuadrilla (H68)
- **Endpoint:** `POST /api/misiones/{id}/cerrar`
- **Permiso RBAC requerido:** `misiones:terreno:ejecutar` (y pertenencia operativa a la cuadrilla asignada, salvo rol Administrador).
- **Precondición de estado:** La misión debe encontrarse en estado `EN_CURSO`.
- **Nota de alcance:** No incluye campos ni derivación de Ficha FIBE (propia de la Patrulla Verificadora). Al completar el cierre, el incidente permanece en `EN_ATENCION` a la espera de resolución final en Centro de Mando (H86).

#### Request Body
```json
{
  "resumen_faenas": "Despeje integral de alcantarilla obstruida e instalación de barrera de contención.",
  "horas_hombre": 6.5,
  "estado_terreno": "CONTROLADO",
  "materiales_consumidos": [
    {
      "recurso_id": "b0000000-0000-4000-8000-000000000010",
      "cantidad": 15,
      "unidad": "sacos",
      "observacion": "Muro de contención sector sur"
    }
  ],
  "observaciones": "Calzada habilitada al tránsito.",
  "danos_estimados": "Solera poniente con desgaste superficial.",
  "requiere_apoyo_adicional": false,
  "adjunto_ids": ["f0000000-0000-4000-8000-000000000001"],
  "adjuntos": [],
  "latitud": -39.819588,
  "longitud": -73.245209
}
```
- **Reglas de validación:**
  - `resumen_faenas`: obligatorio, mínimo 15 caracteres útiles (`trim()`).
  - `horas_hombre`: obligatorio, finito, mínimo efectivo `0.01` y máximo `1000`.
  - `estado_terreno`: `FINALIZADO | CONTROLADO | ESTABLE | REQUIERE_SEGUIMIENTO | CRITICO | INACCESIBLE`.
  - `materiales_consumidos`: opcional (máx. 50 ítems), `cantidad` entero `>= 1`, sin `recurso_id` duplicados (normalizado case-insensitive). Solo acepta insumos consumibles (no recursos individuales ni en `EN_MANTENCION`).

#### Response Exitosa (`201 Created`)
- Ejecuta transacción atómica en `sgrai-api`: crea `reporte_terreno` (`tipo_reporte = 'REPORTE_CUADRILLA'`), descuenta stock en `recurso` y `cuadrilla_recurso`, vincula `adjunto`, transiciona `mision.estado = 'COMPLETADA'` con `fecha_cierre`, libera `cuadrilla.estado = 'DISPONIBLE'` (si no tiene otra misión activa) y registra hito `MISION_COMPLETADA`.
- Retorna `{ message, data: { reporteTerreno, mision, cuadrilla, incidente, recursosActualizados, hito } }`.

#### Códigos de Error HTTP
- `400 Bad Request`: Error de validación Zod o intento de descontar recurso individual.
- `401 Unauthorized`: Token JWT ausente o expirado.
- `403 Forbidden`: Sin permiso `misiones:terreno:ejecutar`, cuadrilla ajena o adjunto de otro incidente.
- `404 Not Found`: Misión, recurso o adjunto inexistente.
- `409 Conflict`: Misión no está `EN_CURSO`, stock insuficiente, recurso en `EN_MANTENCION` o adjunto ya vinculado.
- `422 Unprocessable Entity`: Error semántico no encolable en flujo offline.

#### Comportamiento Offline-First
- Sin red o ante fallos `5xx`, `cierreCuadrillaService` encola `CERRAR_FAENA` en IndexedDB (`outbox`) con `_adjuntosPendientesLocalIds`, actualiza la misión localmente como `COMPLETADA` (`sincronizacionPendiente: true`) y guarda `reporteCuadrilla`.
- Al recuperar conectividad, `useConnectivity` resuelve primero las mutaciones `SUBIR_EVIDENCIA` precedentes; si alguna falla transitoriamente, pospone `CERRAR_FAENA` sin perder evidencias.
- Ante rechazo terminal (`400/403/404/409/422`), `useConnectivity` ejecuta `revertirCierreCuadrillaOptimista` (limpiando IndexedDB y `sgrai_evaluaciones_mision_v1`), reconcilia con `obtenerDetalleMision` y emite `sgrai:sync-error`.

---

## 3. Protocolo WebSocket en Tiempo Real

- **Librería cliente:** `socket.io-client`
- **Namespace:** `/`
- **Autenticación en handshake:** `{ auth: { token: "<jwt_token>" } }`

### 2.7 `POST /api/misiones/{id}/apoyo` — Solicitud de Apoyo Adicional desde Terreno (HU-44)

#### Request Body
```json
{
  "requiereApoyoAdicional": true,
  "requiereCuadrillaAdicional": true,
  "detalleApoyoRequerido": "Se solicita motoniveladora y cuadrilla adicional de despeje",
  "resumenTecnico": "Árbol de gran porte bloqueando ambas pistas",
  "observaciones": "Sector con tránsito suspendido"
}
```
- **Reglas de validación:**
  - `requiereApoyoAdicional`: obligatorio (`true`).
  - `requiereCuadrillaAdicional`: booleano opcional (`false` por defecto).
  - `detalleApoyoRequerido`: obligatorio cuando se solicita apoyo, entre `5` y `1000` caracteres útiles (`trim()`).

#### Response Exitosa (`201 Created`)
- Registra `reporte_terreno` (`tipo_reporte = 'SOLICITUD_APOYO'`) manteniendo la misión `EN_CURSO` sin interrumpir la faena.
- Emite evento WebSocket `mision:apoyo_solicitado` hacia la sala `encargado` y actualiza el estado de alerta del incidente.

#### Comportamiento Offline-First
- Ante falta de conexión o códigos recuperables (`408`, `429`, `5xx` o error de red), `solicitudApoyoService` guarda la solicitud en `solicitudesApoyoLocales` (`sincronizado: false`) y encola `SOLICITAR_APOYO` en `outbox` sin deduplicar por `(tipo, url)` para preservar múltiples solicitudes consecutivas en orden FIFO.
- Ante rechazo terminal (`400/403/404/409/422`) al drenar la cola, `useConnectivity` elimina la acción del `outbox`, revierte la solicitud fallida recalculando `requiereApoyoAdicional`, `requiereCuadrillaAdicional` y `ultimoDetalleApoyoRequerido`, emite `sgrai:sync-error` y reconcilia con `obtenerDetalleMision`.

---

## 3. Protocolo WebSocket en Tiempo Real

- **Librería cliente:** `socket.io-client`
- **Namespace:** `/`
- **Autenticación en handshake:** `{ auth: { token: "<jwt_token>" } }`

---

### Canales y Eventos

1. **Suscripción a Unidad:**
   - La patrulla escucha en `patrulla:{patrullaId}`.
   - La cuadrilla escucha en `cuadrilla:{cuadrillaId}`.
   - **Evento recibido `mision:asignada`:**
     ```json
     {
       "misionId": "mis-102",
       "incidenteId": "inc-450",
       "codigoIncidente": "INC-2026-00450",
       "tipologia": "CAIDA_ARBOL",
       "direccion": "Av. Ramón Picarte 1230, Valdivia",
       "coordenadas": { "lat": -39.8142, "lng": -73.2459 },
       "prioridad": "ALTA",
       "fechaDespacho": "2026-10-27T16:00:00Z"
     }
     ```

2. **Emisión de Telemetría GPS:**
   - **Evento emitido `telemetria:posicion` (H70):**
     ```json
     {
       "unidadId": "f1000000-0000-4000-8000-000000000050",
       "tipoUnidad": "PATRULLA", // o "CUADRILLA"
       "lat": -39.81422,
       "lng": -73.24589,
       "timestamp": "2026-10-27T16:05:00.000Z",
       "rumbo": 180,
       "precision": 8.5,
       "velocidad": 12.3
     }
     ```

3. **Actualización de Estado de Cuadrilla (`cuadrilla:actualizada`, H41 / H68):**
   - **Sala escuchada:** `cuadrilla:{cuadrillaId}` (y salas de monitoreo `encargado`, `sala:encargados`, `supervisor`, `mapa`).
   - **Payload recibido:**
     ```json
     {
       "id": "50000000-0000-4000-8000-000000000001",
       "nombre": "Cuadrilla Vías y Canales 1",
       "estado": "DISPONIBLE"
     }
     ```
   - **Efecto en PWA:** `useTerrenoSocket` actualiza la caché local y despacha `sgrai:mision-sincronizada` para refrescar la disponibilidad de la unidad tras cierre o rechazo de misión.

4. **Conclusión de Operativo de Recuperación (H75):**
   - Cuando el Encargado decreta el cierre (`POST /api/eventos-atp/recuperacion/{id}/cerrar` desde `sgrai-web`), `sgrai-api` emite hacia la sala `patrulla:{patrullaId}`:
     - `mision:actualizada` con estado `COMPLETADA`.
     - `patrulla:actualizada` (con el estado vigente de la patrulla, por ejemplo `DISPONIBLE` si no tiene otras misiones activas).
     - `recuperacion:actualizada` con el resumen de cierre del operativo.
   - `useTerrenoSocket` propaga estos eventos mediante `CustomEvent('sgrai:mision-sincronizada')`, refrescando automáticamente la bandeja `/patrulla/misiones`, los componentes de inicio (`TerrenoResumenOperativo`, `TerrenoSiguienteMision`) y el detalle `/patrulla/misiones/[id]`.

5. **Resolución Formal del Incidente (`incidente:actualizado`, HU-86):**
   - **Evento recibido:** `incidente:actualizado`.
   - **Salas de destino:** `patrulla:{patrullaId}` y/o `cuadrilla:{cuadrillaId}` de las unidades asociadas al incidente, además de las salas de mando (`sala:encargados`, `encargado`, `mapa`).
   - **Formato del mensaje (envoltorio estándar de `sgrai-api`):**
     ```json
     {
       "evento": "incidente:actualizado",
       "datos": {
         "id": "30000000-0000-4000-8000-000000000001",
         "codigo": "INC-2026-0001",
         "nuevoEstado": "RESUELTO",
         "prioridad": "ALTA",
         "fechaCierre": "2026-12-01T17:25:00.000Z",
         "actualizadoEn": "2026-12-01T17:25:00.000Z"
       },
       "emitidoEn": "2026-12-01T17:25:00.050Z"
     }
     ```
   - **Compatibilidad:** los hooks `useTerrenoSocket` y `useMisionesSocket` aceptan tanto el envoltorio `{ evento, datos }` como un payload plano `{ id, codigo, nuevoEstado }`.
   - **Efecto en PWA:** al recibir `nuevoEstado === 'RESUELTO'`, la PWA despacha `sgrai:incidente-actualizado` y `sgrai:incidente-resuelto` (además de `sgrai:mision-sincronizada`), refresca el detalle/bandeja de misiones, muestra el chip de incidente **Resuelto** y bloquea acciones operativas de la misión en modo solo lectura. Si el evento se pierde por falta de conectividad, la reconexión y el refresco por foco/polling reconcilian el estado mediante `GET /api/misiones/{id}`.

---

## 5. Reporte de Cierre de Operativo de Recuperación desde Terreno (H75)

### 5.1 Enviar Reporte de Cierre de Recuperación (Patrulla)
- **Historia:** H75
- **Método:** `POST`
- **Ruta:** `/api/misiones/{id}/reportar-cierre-recuperacion`
- **Autenticación requerida:** Sí (`Authorization: Bearer <token>`)
- **Permiso RBAC requerido:** `reportes:crear`
- **Soporte Offline-First:** Encolado en IndexedDB bajo `AccionOutboxTipo = 'REPORTAR_CIERRE_RECUPERACION'` (`useConnectivity` sincroniza en `200` y realiza rollback + `sgrai:sync-error` ante `400`/`403`/`404`/`409`/`422`).

#### Request Body (`ReportarCierreRecuperacionInput`)
```json
{
  "resumenCierre": "Entrega de 10 planchas de zinc completada en sector Collico.",
  "consumos": [
    {
      "recursoId": "20000000-0000-4000-8000-000000000010",
      "cantidadConsumida": 10
    }
  ],
  "latitud": -39.8142,
  "longitud": -73.2459
}
```
- **Reglas de validación:**
  - `resumenCierre`: obligatorio, `10` a `2000` caracteres.
  - `consumos`: sin `recursoId` duplicados; `cantidadConsumida >= 0` y `<= cantidadAsignada`; si el recurso tiene `esIndividual: true`, no admite consumo mayor a `0`.
  - `latitud` / `longitud`: opcionales, pero deben informarse ambas juntas si se incluyen.

#### Response Exitosa (`200 OK`)
```json
{
  "message": "Reporte de cierre enviado al Centro de Mando. Pendiente de confirmación formal.",
  "data": {
    "misionId": "10000000-0000-4000-8000-000000000001",
    "recuperacionId": "30000000-0000-4000-8000-000000000001",
    "reportePatrulla": {
      "resumen": "Entrega de 10 planchas de zinc completada en sector Collico.",
      "consumos": [
        {
          "recursoId": "20000000-0000-4000-8000-000000000010",
          "cantidadConsumida": 10
        }
      ],
      "reportadoEn": "2026-12-01T18:30:00.000Z",
      "reportadoPor": {
        "id": "40000000-0000-4000-8000-000000000001",
        "nombre": "Juan Silva"
      }
    },
    "hito": {
      "id": "50000000-0000-4000-8000-000000000001",
      "hito": "REPORTE_CIERRE_RECUPERACION",
      "descripcion": "Patrulla reportó término de operativo de recuperación en terreno.",
      "registradoPorId": "40000000-0000-4000-8000-000000000001",
      "latitud": -39.8142,
      "longitud": -73.2459,
      "creadoEn": "2026-12-01T18:30:00.000Z"
    }
  }
}
```

#### Códigos de Error
- `400 Bad Request`: datos inválidos, recursos no asignados, consumo excedido o consumo sobre activo `esIndividual: true`.
- `401 Unauthorized`: token ausente o expirado.
- `403 Forbidden`: usuario sin permiso `reportes:crear` o misión perteneciente a otra patrulla.
- `404 Not Found`: misión u operativo de recuperación no encontrado.
- `409 Conflict`: la misión no está `EN_CURSO` o el operativo ya fue concluido/cancelado.

---

## 6. Soporte de Misiones Preventivas de Patrulla (HU-33)

### Endpoint de Consulta de Evento Preventivo

- **Ruta:** `GET /api/eventos-atp/prevencion/{id}`
- **Tipo de respuesta:** `EventoPrevencionDetalleResponse` (`src/types/api-generated.d.ts`), consumido mediante `openapi-fetch` desde `obtenerDetalleEventoPrevencion` en `src/services/prevencionService.ts`.
- **Resiliencia Offline / RBAC:** Ante respuesta `401` invoca `handleUnauthorizedSession()`. Ante ausencia de cobertura celular o error `403`, degrada silenciosamente al caché local de `IndexedDB` (`catalogo` bajo clave `evento_prevencion_{id}`) y a los datos previamente persistidos desde el canal en tiempo real.
- **Trazabilidad de Recursos:** Los elementos de `recursosAsignados[]` se filtran por `evento_prevencion_recurso.mision_id` mediante `filtrarRecursosDeMision`, diferenciando `Activo individual` (`esIndividual: true`) de `Insumo a granel` (`esIndividual: false`).

### Evento WebSocket `prevencion:actualizada`

- **Sala de escucha:** `patrulla:<patrullaId>` (`sala:patrulla:<patrullaId>`).
- **Efecto en cliente:** `useTerrenoSocket.ts` y `NotificacionesTerrenoContext.tsx` procesan el payload con `procesarPrevencionActualizada` (`src/services/notificacionesService.ts`), generan alerta prioritaria inmediata con resumen de recursos y persisten la misión (`tipoMision: 'PREVENCION'`, `incidenteId: ''`) en `IndexedDB` sin emitir ACKs remotos para identificadores sintéticos `prev-*`.
- **Estado de Unidad:** La patrulla asignada refleja `EN_PREVENCION` (`En prevención`) tras el despacho y la aceptación de misión.
