'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  loginUsuario,
  obtenerUsuarioActivo,
  SeguridadServiceError,
} from '@/services/seguridadService';
import {
  removeAuthCookie,
} from '@/lib/utils/cookieUtils';
import {
  tieneAccesoAppTerreno,
  type LoginRequest,
  type UsuarioPerfilSesion,
  type UsuarioActivoDetalle,
  type EstadoAsignacionUnidad,
} from '@/types/seguridad';
import {
  purgarAlmacenamientoSensiblePwa,
  resetUnauthorizedSessionState,
  suppressUnauthorizedSession,
} from '@/lib/api/client';
import { limpiarAlmacenamientoOffline } from '@/services/offlineQueue';
import { registrarPatrullaEnHistorial } from '@/services/perfilTerrenoService';
import { desconectarSocket } from '@/lib/socket/socketClient';
import { desconectarSocketTerreno } from '@/lib/socket/terrenoSocket';

const SESSION_PROFILE_KEY = 'sgrai_usuario_sesion';

interface PerfilSesionGuardado {
  perfil: UsuarioPerfilSesion;
  expiraEn?: number;
}

function leerPerfilGuardado(): UsuarioPerfilSesion | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PerfilSesionGuardado | UsuarioPerfilSesion;
    if (parsed && typeof parsed === 'object' && 'perfil' in parsed) {
      if (typeof parsed.expiraEn === 'number' && parsed.expiraEn <= Date.now()) {
        window.sessionStorage.removeItem(SESSION_PROFILE_KEY);
        return null;
      }
      return parsed.perfil;
    }
    return parsed as UsuarioPerfilSesion;
  } catch {
    return null;
  }
}

function guardarPerfilSesion(perfil: UsuarioPerfilSesion | null, expiraEnMs?: number): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (!perfil) {
      window.sessionStorage.removeItem(SESSION_PROFILE_KEY);
    } else {
      const payload: PerfilSesionGuardado = {
        perfil,
        expiraEn: expiraEnMs ?? Date.now() + 8 * 60 * 60 * 1000,
      };
      window.sessionStorage.setItem(SESSION_PROFILE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export interface AuthContextValue {
  usuario: UsuarioPerfilSesion | null;
  token: string | null;
  cargando: boolean;
  autenticado: boolean;
  esPatrulla: boolean;
  esCuadrilla: boolean;
  esLiderUnidad?: boolean;
  unidadActiva: boolean;
  tieneUnidadAsignada: boolean;
  estadoAsignacion: EstadoAsignacionUnidad;
  tienePermiso: (permiso: string) => boolean;
  tieneAlgunPermiso: (permisos: string[]) => boolean;
  login: (credenciales: LoginRequest) => Promise<UsuarioPerfilSesion>;
  logout: () => void;
  recargarSesion: () => Promise<void>;
  actualizarUnidadAsignada?: (unidadId: string, unidadNombre: string, unidadActiva?: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioPerfilSesion | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);

  const mapDetalleAUsuarioPerfil = useCallback(
    (detalle: UsuarioActivoDetalle): UsuarioPerfilSesion => {
      const tieneUnidad = Boolean(detalle.unidadId || detalle.unidadNombre);
      return {
        id: detalle.id,
        rut: detalle.rut,
        nombre: detalle.nombre,
        email: detalle.email,
        rolId: detalle.rol?.id || '',
        rolNombre: detalle.rol?.nombre || '',
        rolCodigo: detalle.rol?.codigo || '',
        rolEsGlobal: Boolean(detalle.rol?.esGlobal),
        cuadranteId: detalle.cuadranteId ?? (detalle as unknown as { cuadrante?: { id?: string } })?.cuadrante?.id ?? null,
        cuadranteNombre: detalle.cuadranteNombre ?? (detalle as unknown as { cuadrante?: { nombre?: string } })?.cuadrante?.nombre ?? null,
        permisos: Array.isArray(detalle.permisos)
          ? detalle.permisos
          : (detalle.rol as unknown as { permisos?: string[] } | undefined)?.permisos || [],
        puedeAccederTerreno: Boolean(detalle.puedeAccederTerreno),
        soloTerreno: Boolean(detalle.soloTerreno),
        unidadTipo: detalle.unidadTipo ?? null,
        unidadId: detalle.unidadId ?? null,
        unidadNombre: detalle.unidadNombre ?? null,
        esLiderUnidad: detalle.esLiderUnidad,
        unidadActiva:
          detalle.unidadActiva !== undefined
            ? detalle.unidadActiva
            : tieneUnidad
            ? true
            : undefined,
      };
    },
    []
  );

  // Inicialización de sesión desde cookie HttpOnly vía /api/seguridad/usuario-activo
  const recargarSesion = useCallback(async () => {
    let redirigiendo = false;
    try {
      const detalle = await obtenerUsuarioActivo();
      const perfil = mapDetalleAUsuarioPerfil(detalle);

      // Si la API remota aún no incluye unidad, intentar recuperar asignación previa desde sesión guardada
      if (!perfil.unidadId && !perfil.unidadNombre) {
        const guardado = leerPerfilGuardado();
        if (guardado?.id === perfil.id && (guardado.unidadId || guardado.unidadNombre)) {
          perfil.unidadId = guardado.unidadId;
          perfil.unidadNombre = guardado.unidadNombre;
          perfil.unidadActiva = guardado.unidadActiva ?? true;
        }
      }

      if (!tieneAccesoAppTerreno(perfil)) {
        // No eliminar la cookie sgrai_auth_token para preservar la sesión activa en sgrai-web (/gestion)
        setUsuario(null);
        setToken(null);
        try {
          if (typeof window !== 'undefined' && window.location) {
            const pathnameActual = window.location.pathname || '';
            if (!pathnameActual.startsWith('/terreno/login') && pathnameActual !== '/login') {
              redirigiendo = true;
              const returnUrl = encodeURIComponent(
                pathnameActual.startsWith('/terreno') ? pathnameActual : '/terreno'
              );
              const loginUrl = new URL(
                `/terreno/login?motivo=sin_permiso_terreno&returnUrl=${returnUrl}`,
                window.location.origin
              ).toString();
              window.location.assign(loginUrl);
            }
          }
        } catch {
          redirigiendo = false;
        }
        return;
      }

      resetUnauthorizedSessionState();
      guardarPerfilSesion(perfil);
      setToken(null);
      setUsuario(perfil);
      void import('@/services/offlineQueue')
        .then(({ asegurarPropietarioOffline }) => asegurarPropietarioOffline(perfil.id))
        .catch(() => {});
      if (perfil.unidadId) {
        void registrarPatrullaEnHistorial(perfil);
      }
    } catch (error) {
      if (
        error instanceof SeguridadServiceError &&
        (error.status === 401 || error.status === 403)
      ) {
        removeAuthCookie();
        guardarPerfilSesion(null);
        void limpiarAlmacenamientoOffline();
        setUsuario(null);
        setToken(null);
      } else {
        const perfilRespaldo = leerPerfilGuardado();
        if (perfilRespaldo && tieneAccesoAppTerreno(perfilRespaldo)) {
          setToken(null);
          setUsuario(perfilRespaldo);
        } else {
          removeAuthCookie();
          guardarPerfilSesion(null);
          void limpiarAlmacenamientoOffline();
          setUsuario(null);
          setToken(null);
        }
      }
    } finally {
      if (!redirigiendo) {
        setCargando(false);
      }
    }
  }, [mapDetalleAUsuarioPerfil]);

  useEffect(() => {
    void recargarSesion();
  }, [recargarSesion]);

  const login = useCallback(
    async (credenciales: LoginRequest): Promise<UsuarioPerfilSesion> => {
      setCargando(true);
      try {
        const respuesta = await loginUsuario(credenciales);

        // Validación estricta por permiso de acceso a terreno
        if (!tieneAccesoAppTerreno(respuesta.usuario)) {
          throw new SeguridadServiceError(
            403,
            'Acceso restringido: Su rol no posee el permiso requerido para ingresar a la aplicación móvil de terreno.'
          );
        }

        const expiraEnMs = respuesta.expiraEn
          ? Date.parse(respuesta.expiraEn) || Date.now() + 8 * 60 * 60 * 1000
          : Date.now() + 8 * 60 * 60 * 1000;
        resetUnauthorizedSessionState();
        guardarPerfilSesion(respuesta.usuario, expiraEnMs);
        setToken(null);
        setUsuario(respuesta.usuario);
        if (respuesta.usuario.unidadId) {
          void registrarPatrullaEnHistorial(respuesta.usuario);
        }
        return respuesta.usuario;
      } finally {
        setCargando(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    suppressUnauthorizedSession();
    desconectarSocket();
    desconectarSocketTerreno();
    try {
      if (typeof fetch === 'function') {
        await fetch('/api/seguridad/logout', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-Auth-Client': 'terreno',
          },
        });
      }
    } catch {
      // Ignorar errores de red al cerrar sesión
    }
    removeAuthCookie();
    guardarPerfilSesion(null);
    await Promise.allSettled([
      limpiarAlmacenamientoOffline(),
      purgarAlmacenamientoSensiblePwa(),
    ]);
    setUsuario(null);
    setToken(null);
    try {
      if (typeof window !== 'undefined' && window.location) {
        const target = window.location.pathname.startsWith('/terreno')
          ? '/terreno/login'
          : '/login';
        const targetUrl = new URL(target, window.location.origin).toString();
        window.location.assign(targetUrl);
      }
    } catch {
      // Ignorado en pruebas unitarias
    }
  }, []);

  const permisosActuales = usuario?.permisos || [];
  const esPatrulla =
    usuario?.unidadTipo === 'PATRULLA' ||
    (usuario?.unidadTipo !== 'CUADRILLA' &&
      (permisosActuales.includes('misiones:terreno:verificar') ||
        permisosActuales.includes('terreno:patrulla:asignable')));
  const esCuadrilla =
    usuario?.unidadTipo === 'CUADRILLA' ||
    (usuario?.unidadTipo !== 'PATRULLA' &&
      (permisosActuales.includes('misiones:terreno:ejecutar') ||
        permisosActuales.includes('terreno:cuadrilla:asignable') ||
        permisosActuales.includes('terreno:cuadrilla:delegable')));
  const tieneUnidadAsignada = Boolean(usuario?.unidadId || usuario?.unidadNombre);
  const unidadActiva = tieneUnidadAsignada && usuario?.unidadActiva === true;
  const estadoAsignacion: EstadoAsignacionUnidad = !tieneUnidadAsignada
    ? 'SIN_ASIGNACION'
    : usuario?.unidadActiva === true
    ? 'ACTIVA'
    : 'DESACTIVADA';
  const autenticado = Boolean(usuario);

  const tienePermiso = useCallback(
    (permiso: string): boolean => {
      if (!usuario) return false;
      const listaPermisos = usuario.permisos || [];
      return listaPermisos.includes('*') || listaPermisos.includes(permiso);
    },
    [usuario]
  );

  const tieneAlgunPermiso = useCallback(
    (permisos: string[]) => {
      if (permisos.length === 0) return true;
      return permisos.some((p) => tienePermiso(p));
    },
    [tienePermiso]
  );

  const actualizarUnidadAsignada = useCallback(
    (unidadId: string, unidadNombre: string, unidadActiva = true) => {
      setUsuario((prev) => {
        if (!prev) return null;
        if (
          prev.unidadId === unidadId &&
          prev.unidadNombre === unidadNombre &&
          prev.unidadActiva === unidadActiva
        ) {
          return prev;
        }
        const actualizado: UsuarioPerfilSesion = {
          ...prev,
          unidadId,
          unidadNombre,
          unidadActiva,
        };
        guardarPerfilSesion(actualizado);
        return actualizado;
      });
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        usuario,
        token,
        cargando,
        autenticado,
        esPatrulla,
        esCuadrilla,
        esLiderUnidad: usuario?.esLiderUnidad,
        unidadActiva,
        tieneUnidadAsignada,
        estadoAsignacion,
        tienePermiso,
        tieneAlgunPermiso,
        login,
        logout,
        recargarSesion,
        actualizarUnidadAsignada,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
