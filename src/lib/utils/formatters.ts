/**
 * Utilidades de formateo para convertir códigos/enums técnicos a lenguaje natural legible por humanos.
 * Regla de accesibilidad y diseño de terreno SGRAI.
 */

import {
  formatearEtiquetaSegura,
  ETIQUETAS_ESTADO,
  ETIQUETAS_PRIORIDAD,
  ETIQUETAS_TIPOLOGIA,
  ETIQUETAS_ROL,
  ETIQUETAS_TIPO_MISION,
  ETIQUETAS_DICTAMEN_ATENCION,
  ETIQUETAS_ESTADO_TERRENO,
  ETIQUETAS_COMPROMISO_VIVIENDA,
  ETIQUETAS_HITO,
  formatearHitoBitacora,
  limpiarTituloMision,
} from './labels';

export { limpiarTituloMision, formatearHitoBitacora };

/**
 * Convierte un código o enum de estado operativo a formato de lenguaje natural.
 * Ej: 'DISPONIBLE' -> 'Disponible', 'EN_CURSO' -> 'En curso', 'FINALIZADA' -> 'Finalizada'.
 */
export function formatearEstado(estado?: string | null): string {
  return formatearEtiquetaSegura(estado, ETIQUETAS_ESTADO);
}

/**
 * Convierte un código o enum de prioridad a formato de lenguaje natural.
 * Ej: 'CRITICA' -> 'Crítica', 'ALTA' -> 'Alta', 'MEDIA' -> 'Media', 'BAJA' -> 'Baja'.
 */
export function formatearPrioridad(prioridad?: string | null): string {
  return formatearEtiquetaSegura(prioridad, ETIQUETAS_PRIORIDAD);
}

/**
 * Convierte un código o texto de tipología a lenguaje natural sanitizando prefijos técnicos.
 */
export function formatearTipologia(tipologia?: string | null): string {
  if (!tipologia) return 'Sin tipología';
  const limpia = limpiarTituloMision(tipologia);
  return formatearEtiquetaSegura(limpia || tipologia, ETIQUETAS_TIPOLOGIA);
}

/**
 * Convierte un código de rol institucional a formato legible.
 */
export function formatearRol(rol?: string | null): string {
  return formatearEtiquetaSegura(rol, ETIQUETAS_ROL);
}

/**
 * Convierte un código de dictamen de atención operativa a lenguaje natural.
 */
export function formatearDictamenAtencion(dictamen?: string | null): string {
  return formatearEtiquetaSegura(dictamen, ETIQUETAS_DICTAMEN_ATENCION);
}

/**
 * Convierte un estado constatado de terreno a lenguaje natural.
 */
export function formatearEstadoTerreno(estadoTerreno?: string | null): string {
  return formatearEtiquetaSegura(estadoTerreno, ETIQUETAS_ESTADO_TERRENO);
}

/**
 * Convierte un tipo táctico de misión a lenguaje natural.
 */
export function formatearTipoMision(tipoMision?: string | null): string {
  return formatearEtiquetaSegura(tipoMision, ETIQUETAS_TIPO_MISION);
}

/**
 * Determina si una misión corresponde a prevención territorial (sin incidente previo obligatorio §3.4).
 */
export function esMisionDePrevencion(
  mision?: { tipoMision?: string | null; datosAdicionales?: Record<string, unknown> } | null
): boolean {
  if (!mision) return false;
  const tipoRaiz =
    typeof mision.tipoMision === 'string' ? mision.tipoMision.trim().toUpperCase() : '';
  if (tipoRaiz === 'PREVENCION') return true;
  const tipoAdicional =
    typeof mision.datosAdicionales?.tipoMision === 'string'
      ? mision.datosAdicionales.tipoMision.trim().toUpperCase()
      : '';
  return tipoAdicional === 'PREVENCION';
}

/**
 * Formatea fechas y timestamps en formato de 24 horas y sin segundos ("DD-MM-YYYY HH:mm").
 * Ejemplo: "30-10-2026 01:07".
 */
export function formatearFechaHora24h(fecha?: string | Date | null): string {
  if (!fecha) return 'Sin fecha';
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha;
  if (isNaN(d.getTime())) return 'Fecha inválida';

  const pad = (n: number) => String(n).padStart(2, '0');
  const dia = pad(d.getDate());
  const mes = pad(d.getMonth() + 1);
  const anio = d.getFullYear();
  const horas = pad(d.getHours());
  const minutos = pad(d.getMinutes());

  return `${dia}-${mes}-${anio} ${horas}:${minutos}`;
}

const PRIORIDAD_PESO: Record<string, number> = {
  CRITICA: 4,
  ALTA: 3,
  MEDIA: 2,
  BAJA: 1,
};

/**
 * Ordena misiones primero por prioridad (Crítica > Alta > Media > Baja) y secundariamente por fecha más reciente.
 */
export function ordenarMisionesPorPrioridadYFecha<T extends { prioridad?: string | null; fechaDespacho?: string | null; actualizadoEn?: string | null }>(
  misiones: T[]
): T[] {
  return [...misiones].sort((a, b) => {
    const pesoA = PRIORIDAD_PESO[a.prioridad?.toUpperCase() || ''] || 0;
    const pesoB = PRIORIDAD_PESO[b.prioridad?.toUpperCase() || ''] || 0;
    if (pesoB !== pesoA) {
      return pesoB - pesoA;
    }
    const fechaA = new Date(a.fechaDespacho || a.actualizadoEn || 0).getTime();
    const fechaB = new Date(b.fechaDespacho || b.actualizadoEn || 0).getTime();
    return fechaB - fechaA;
  });
}

const DICCIONARIO_HUMANIZACION_ENUMS: Record<string, string> = {
  ...ETIQUETAS_HITO,
  ...ETIQUETAS_ESTADO,
  ...ETIQUETAS_TIPO_MISION,
  ...ETIQUETAS_PRIORIDAD,
  ...ETIQUETAS_ESTADO_TERRENO,
  ...ETIQUETAS_DICTAMEN_ATENCION,
  ...ETIQUETAS_COMPROMISO_VIVIENDA,
};

/**
 * Reemplaza códigos enum internos (ej. 'EN_VERIFICACION', 'EN_PREVENCION', 'DESPACHADA')
 * dentro de mensajes del backend por etiquetas legibles en español.
 */
export function humanizarTextoConEnums(texto: string): string {
  if (!texto) return texto;
  return texto.replace(/['"]?([A-Z]{2,}(?:_[A-Z0-9]+)*)['"]?/g, (match, token: string) => {
    const etiqueta = DICCIONARIO_HUMANIZACION_ENUMS[token];
    if (etiqueta) return etiqueta;
    return match;
  });
}

/**
 * Ordena un listado de misiones de forma descendente según la fecha de última actualización (H37).
 * Si actualizadoEn está ausente, recurre a fechaDespacho o creadoEn.
 */
export function ordenarMisionesPorActualizacion<
  T extends { actualizadoEn?: string | null; fechaDespacho?: string | null; creadoEn?: string | null }
>(misiones: T[]): T[] {
  return [...misiones].sort((a, b) => {
    const fechaA = new Date(a.actualizadoEn || a.fechaDespacho || a.creadoEn || 0).getTime();
    const fechaB = new Date(b.actualizadoEn || b.fechaDespacho || b.creadoEn || 0).getTime();
    return fechaB - fechaA;
  });
}

