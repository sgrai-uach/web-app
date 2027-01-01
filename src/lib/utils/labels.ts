/**
 * Módulo único y tipado de etiquetas de lenguaje natural para SGRAI PWA.
 * Regla UX: Ningún enum crudo ni valor interno debe exponerse en pantalla.
 */

export const ETIQUETAS_ESTADO: Record<string, string> = {
  REPORTADO: 'Reportado',
  DERIVADO_CUADRANTE: 'Derivado a Cuadrante',
  VERIFICANDO: 'Verificando',
  EN_ATENCION: 'En atención',
  RESUELTO: 'Resuelto',
  PLANIFICADA: 'Planificada',
  DESPACHADA: 'Despachada',
  ASIGNADA: 'Asignada',
  EN_RUTA: 'En ruta',
  EN_TERRENO: 'En terreno',
  EN_CURSO: 'En curso',
  EN_EJECUCION: 'En ejecución',
  EN_PROCESO: 'En proceso',
  COMPLETADA: 'Finalizada',
  FINALIZADA: 'Finalizada',
  CERRADA: 'Cerrada',
  CANCELADA: 'Cancelada',
  RECHAZADA: 'Rechazada',
  NO_ABORDABLE: 'No abordable',
  DISPONIBLE: 'Disponible',
  NO_DISPONIBLE: 'No disponible',
  EN_MANTENCION: 'En mantención',
  EN_MISION: 'En misión',
  EN_VERIFICACION: 'En verificación',
  EN_PREVENCION: 'En prevención',
  EN_RECUPERACION: 'En recuperación',
  BAJO_STOCK: 'Bajo stock',
  ASIGNADO: 'Asignado',
};

export const ETIQUETAS_PRIORIDAD: Record<string, string> = {
  CRITICA: 'Crítica',
  ALTA: 'Alta',
  MEDIA: 'Media',
  BAJA: 'Baja',
};

export const ETIQUETAS_COMPROMISO_VIVIENDA: Record<string, string> = {
  SIN_DANO: 'Sin daño',
  LEVE: 'Daño leve',
  MODERADO: 'Daño moderado',
  GRAVE_INHABITABLE: 'Grave / Inhabitable',
};

export const ETIQUETAS_TIPOLOGIA: Record<string, string> = {
  CAIDA_ARBOL: 'Caída de árbol',
  ANEGAMIENTO: 'Anegamiento',
  INUNDACION_VIAL: 'Inundación vial',
  DESLIZAMIENTO: 'Deslizamiento',
  CORTE_SUMINISTRO: 'Corte de suministro',
  POSTE_DANIADO: 'Poste dañado',
  COLAPSO_ESTRUCTURAL: 'Colapso estructural',
  ACCIDENTE_TRANSITO: 'Accidente de tránsito',
  INCENDIO_ESTRUCTURAL: 'Incendio estructural',
  INCENDIO_FORESTAL: 'Incendio forestal',
  DERRUMBE: 'Derrumbe',
  MICROBASURAL: 'Microbasural',
  OTRO: 'Otro incidente',
};

export const ETIQUETAS_ROL: Record<string, string> = {
  PATRULLA_VERIFICADORA: 'Patrulla Verificadora',
  CAPATAZ_CUADRILLA: 'Capataz de Cuadrilla',
  DELEGADO_CUADRILLA: 'Capataz de Cuadrilla',
  BRIGADISTA: 'Brigadista',
  LIDER_CUADRANTE: 'Líder de Cuadrante',
  ENCARGADO: 'Encargado de Operaciones',
  ADMIN: 'Administrador',
  ADMINISTRADOR: 'Administrador',
  CALL_CENTER: 'Call Center',
  SUPERVISOR: 'Encargado Comunal',
};

export const ETIQUETAS_TIPO_MISION: Record<string, string> = {
  VERIFICACION: 'Verificación de terreno',
  ATENCION_CUADRILLA: 'Faena de cuadrilla',
  PREVENCION: 'Prevención territorial',
  RECUPERACION: 'Recuperación operativa',
  ASISTENCIA_SOCIAL: 'Asistencia social',
};

export const ETIQUETAS_DICTAMEN_ATENCION: Record<string, string> = {
  REQUIERE_CUADRILLA: 'Requiere cuadrilla',
  NO_ABORDABLE: 'No abordable',
};

export const ETIQUETAS_ESTADO_TERRENO: Record<string, string> = {
  CRITICO: 'Crítico',
  ESTABLE: 'Estable',
  INACCESIBLE: 'Inaccesible',
  CONTROLADO: 'Controlado',
  FINALIZADO: 'Finalizado',
  REQUIERE_SEGUIMIENTO: 'Requiere seguimiento',
};

export const ETIQUETAS_HITO: Record<string, string> = {
  PLANIFICACION: 'Misión planificada',
  MISION_PLANIFICADA: 'Misión planificada',
  CREACION: 'Misión planificada',
  DESPACHADA: 'Misión despachada',
  MISION_DESPACHADA: 'Misión despachada',
  PATRULLA_DESPACHADA: 'Patrulla verificadora despachada',
  CUADRILLA_DESPACHADA: 'Cuadrilla despachada',
  PATRULLA_EN_TRANSITO: 'Patrulla en tránsito',
  MISION_ACEPTADA: 'Misión aceptada',
  ACEPTACION_MISION: 'Misión aceptada',
  LLEGADA_TERRENO: 'Llegada a terreno',
  LLEGADA_A_SITIO: 'Llegada a terreno',
  EN_RUTA: 'En ruta al sitio',
  REPORTE_PARCIAL: 'Reporte parcial',
  REPORTE_EMITIDO: 'Reporte emitido',
  REPORTE_TERRENO: 'Reporte técnico emitido',
  REPORTE_TERRENO_REGISTRADO: 'Reporte de terreno registrado',
  APOYO_SOLICITADO: 'Apoyo adicional solicitado en terreno',
  APOYO_LOGISTICO_SOLICITADO: 'Apoyo logístico solicitado',
  SOLICITUD_DE_APOYO: 'Solicitud de apoyo',
  TIPOLOGIA_RECLASIFICADA: 'Tipología reclasificada en terreno',
  TIPOLOGIA_CONFIRMADA: 'Tipología confirmada en terreno',
  PRIORIDAD_ASIGNADA: 'Prioridad evaluada y asignada en terreno',
  PRIORIDAD_RECTIFICADA: 'Prioridad rectificada en terreno',
  EVALUACION_INICIADA: 'Evaluación iniciada en terreno',
  EVALUACION_COMPLETADA: 'Evaluación completada',
  EVALUACION_FINALIZADA: 'Evaluación finalizada',
  VERIFICACION_COMPLETADA: 'Verificación completada',
  VERIFICACION_FINALIZADA: 'Verificación finalizada',
  REPORTE_VERIFICACION_CIERRE: 'Informe técnico de verificación y cierre registrado',
  CIERRE_VERIFICACION: 'Cierre de verificación en terreno',
  INCIDENTE_NO_ABORDABLE: 'Incidente declarado no abordable en terreno',
  RECHAZADA: 'Misión rechazada',
  MISION_RECHAZADA: 'Misión rechazada',
  RECHAZO_MISION: 'Misión rechazada',
  REASIGNACION_PATRULLA: 'Reasignación de patrulla',
  MISION_COMPLETADA: 'Misión completada',
  MISION_CERRADA: 'Cierre de misión',
  CIERRE_MISION: 'Cierre de misión',
  CIERRE_CUADRILLA: 'Cierre técnico de cuadrilla registrado',
  REPORTE_CUADRILLA: 'Informe técnico final de cuadrilla',
  CUADRILLA_LIBERADA: 'Cuadrilla liberada y disponible',
  PATRULLA_LIBERADA: 'Patrulla verificadora liberada',
  DERIVACION_ASISTENCIA_SOCIAL: 'Derivación a Asistencia Social (DGRD — Ficha FIBE)',
  REPORTE_CIERRE_RECUPERACION: 'Reporte de cierre de recuperación',
  OPERATIVO_CONCLUIDO: 'Operativo concluido',
  MITIGACION_CONCLUIDA: 'Mitigación concluida',
  MISION_CANCELADA: 'Misión cancelada',
  CANCELADA: 'Misión cancelada',
  ABORTADA: 'Misión abortada',
  DESPLIEGUE_INICIO: 'Despliegue en terreno',
  ACTUALIZACION_ESTADO: 'Actualización de estado',
};

/**
 * Convierte un código o enum a texto legible en español natural con respaldo seguro.
 * Nunca muestra valores crudos en mayúsculas ni con guiones bajos.
 */
export function formatearEtiquetaSegura(
  valor?: string | null,
  diccionario?: Record<string, string>
): string {
  if (!valor) return '';
  const limpio = valor.trim();
  if (!limpio) return '';

  const normalizado = limpio.toUpperCase().replace(/\s+/g, '_');

  if (diccionario && diccionario[normalizado]) {
    return diccionario[normalizado];
  }

  // Búsqueda en los diccionarios canónicos del sistema
  if (ETIQUETAS_ESTADO[normalizado]) return ETIQUETAS_ESTADO[normalizado];
  if (ETIQUETAS_PRIORIDAD[normalizado]) return ETIQUETAS_PRIORIDAD[normalizado];
  if (ETIQUETAS_COMPROMISO_VIVIENDA[normalizado]) return ETIQUETAS_COMPROMISO_VIVIENDA[normalizado];
  if (ETIQUETAS_TIPOLOGIA[normalizado]) return ETIQUETAS_TIPOLOGIA[normalizado];
  if (ETIQUETAS_ROL[normalizado]) return ETIQUETAS_ROL[normalizado];
  if (ETIQUETAS_TIPO_MISION[normalizado]) return ETIQUETAS_TIPO_MISION[normalizado];
  if (ETIQUETAS_DICTAMEN_ATENCION[normalizado]) return ETIQUETAS_DICTAMEN_ATENCION[normalizado];
  if (ETIQUETAS_ESTADO_TERRENO[normalizado]) return ETIQUETAS_ESTADO_TERRENO[normalizado];
  if (ETIQUETAS_HITO[normalizado]) return ETIQUETAS_HITO[normalizado];

  // Respaldo seguro: reemplaza guiones bajos por espacios y deja la primera letra en mayúscula
  const sinGuiones = limpio.replace(/_/g, ' ').toLowerCase();
  return sinGuiones.charAt(0).toUpperCase() + sinGuiones.slice(1);
}

/**
 * Obtiene la etiqueta en lenguaje natural para un rol institucional.
 */
export function formatRolLabel(rol?: string | null): string {
  return formatearEtiquetaSegura(rol, ETIQUETAS_ROL);
}

/**
 * Limpia prefijos técnicos de títulos generados ("Triage Caída de árbol..." -> "Caída de árbol...")
 */
export function limpiarTituloMision(titulo?: string | null): string {
  if (!titulo) return '';
  return titulo
    .replace(/^triage\s*[:\-–]?\s*/i, '')
    .replace(/^evaluaci[oó]n\s+(?:de\s+)?[:\-–]?\s*/i, '')
    .replace(/^verificaci[oó]n\s*[:\-–]?\s*/i, '')
    .replace(/\s*-\s*INC-[A-Z0-9-]+$/i, '')
    .trim();
}


/**
 * Obtiene la etiqueta en lenguaje natural de un código de hito de bitácora.
 */
export function formatearHitoBitacora(
  codigo?: string | null,
  etiquetaServidor?: string | null
): string {
  const etiquetaLimpia = typeof etiquetaServidor === 'string' ? etiquetaServidor.trim() : '';
  if (etiquetaLimpia) return etiquetaLimpia;
  return formatearEtiquetaSegura(codigo, ETIQUETAS_HITO) || 'Evento operativo';
}
