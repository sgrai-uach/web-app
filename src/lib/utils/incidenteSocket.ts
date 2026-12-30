export interface IncidenteActualizadoNormalizado {
  id?: string;
  codigo?: string;
  nuevoEstado?: string;
  fechaCierre?: string | null;
  prioridad?: string;
  incidenteId?: string;
}

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
}

/**
 * Normaliza el evento `incidente:actualizado` emitido por sgrai-api tanto en su
 * envoltorio `{ evento, datos, emitidoEn }` como en formato plano.
 */
export function normalizarIncidenteActualizado(
  payload: unknown
): IncidenteActualizadoNormalizado | null {
  if (!esRegistro(payload)) return null;

  const datos = esRegistro(payload.datos)
    ? payload.datos
    : esRegistro(payload.data)
      ? payload.data
      : payload;

  const id =
    typeof datos.id === 'string'
      ? datos.id
      : typeof datos.incidenteId === 'string'
        ? datos.incidenteId
        : undefined;
  const codigo = typeof datos.codigo === 'string' ? datos.codigo : undefined;
  const nuevoEstadoRaw =
    typeof datos.nuevoEstado === 'string'
      ? datos.nuevoEstado
      : typeof datos.estado === 'string'
        ? datos.estado
        : undefined;
  const nuevoEstado = nuevoEstadoRaw ? nuevoEstadoRaw.toUpperCase() : undefined;

  if (!id && !codigo && !nuevoEstado) {
    return null;
  }

  return {
    id,
    codigo,
    nuevoEstado,
    fechaCierre:
      typeof datos.fechaCierre === 'string'
        ? datos.fechaCierre
        : typeof datos.fecha_cierre === 'string'
          ? datos.fecha_cierre
          : null,
    prioridad: typeof datos.prioridad === 'string' ? datos.prioridad : undefined,
    incidenteId: id,
  };
}
