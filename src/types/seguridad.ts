/**
 * Tipos de Seguridad, Autenticación y RBAC para sgrai-pwa (Terreno).
 */

import type { components } from './api-generated';

export const PERMISO_TERRENO_APP_ACCEDER = 'terreno:app:acceder';

export function tieneAccesoAppTerreno(
  usuario?: { puedeAccederTerreno?: boolean; permisos?: string[] } | null
): boolean {
  if (!usuario) return false;
  return (
    Boolean(usuario.puedeAccederTerreno) ||
    (Array.isArray(usuario.permisos) && usuario.permisos.includes(PERMISO_TERRENO_APP_ACCEDER))
  );
}

export type LoginRequest = components['schemas']['LoginRequest'];
export type LoginResponseData = components['schemas']['LoginData'];
export type LoginResponse = components['schemas']['LoginResponse'];
export type UsuarioActivoDetalle = components['schemas']['UsuarioActivoItem'];
export type UsuarioPerfilSesion = components['schemas']['UsuarioPerfilSesion'];

export type EstadoAsignacionUnidad = 'ACTIVA' | 'DESACTIVADA' | 'SIN_ASIGNACION';

export interface HistorialUnidadOperador {
  unidadId: string;
  nombre: string;
  tipoUnidad: 'PATRULLA' | 'CUADRILLA';
  fechaPrimerRegistro: string;
  ultimaVezVisto: string;
  estadoAlMomento: 'ACTIVA' | 'DESACTIVADA';
  cuadrante?: string | null;
}
