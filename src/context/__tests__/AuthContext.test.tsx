import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '../AuthContext';
import * as seguridadService from '@/services/seguridadService';
import * as cookieUtils from '@/lib/utils/cookieUtils';
import * as socketClient from '@/lib/socket/socketClient';
import * as terrenoSocket from '@/lib/socket/terrenoSocket';
import * as apiClientModule from '@/lib/api/client';

vi.mock('@/services/seguridadService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/seguridadService')>();
  return {
    ...actual,
    loginUsuario: vi.fn(),
    obtenerUsuarioActivo: vi.fn(),
  };
});
vi.mock('@/lib/utils/cookieUtils');
vi.mock('@/lib/socket/socketClient', () => ({
  desconectarSocket: vi.fn(),
}));
vi.mock('@/lib/socket/terrenoSocket', () => ({
  desconectarSocketTerreno: vi.fn(),
}));

describe('AuthContext (Control de Sesión y RBAC de Terreno)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue(null);
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockRejectedValue(
      new seguridadService.SeguridadServiceError(401, 'No autenticado')
    );
  });

  it('inicia en estado no autenticado cuando no hay sesión activa', async () => {
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.cargando).toBe(false);
    expect(result.current.autenticado).toBe(false);
    expect(result.current.usuario).toBeNull();
  });

  it('permite login exitoso con rol PATRULLA_VERIFICADORA', async () => {
    vi.mocked(seguridadService.loginUsuario).mockResolvedValue({
      token: 'token-patrulla',
      tipoToken: 'Bearer',
      expiraEn: '2026-10-28T00:00:00Z',
      usuario: {
        id: 'user-patrulla-1',
        rut: '11.111.111-1',
        nombre: 'Juan Patrullero',
        email: 'juan@valdivia.cl',
        rolId: 'rol-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA_VERIFICADORA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Valdivia Centro',
        permisos: ['misiones:terreno:verificar'],
      },
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.login({
        identificador: '11.111.111-1',
        password: 'Password123!',
      });
    });

    expect(result.current.autenticado).toBe(true);
    expect(result.current.esPatrulla).toBe(true);
    expect(result.current.esCuadrilla).toBe(false);
    expect(result.current.usuario?.nombre).toBe('Juan Patrullero');
    expect(cookieUtils.setAuthCookie).not.toHaveBeenCalled();
  });

  it('rechaza login con 403 si el rol no es de terreno (ej: CALL_CENTER o ADMIN)', async () => {
    vi.mocked(seguridadService.loginUsuario).mockResolvedValue({
      token: 'token-admin',
      tipoToken: 'Bearer',
      expiraEn: '2026-10-28T00:00:00Z',
      usuario: {
        id: 'user-admin-1',
        rut: '22.222.222-2',
        nombre: 'Carlos Admin',
        email: 'admin@valdivia.cl',
        rolId: 'rol-admin',
        rolNombre: 'Administrador General',
        rolCodigo: 'ADMIN',
        rolEsGlobal: false,
        puedeAccederTerreno: false,
        soloTerreno: false,
        cuadranteId: null,
        cuadranteNombre: null,
        permisos: ['todo'],
      },
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    let errorCapturado = '';
    await act(async () => {
      try {
        await result.current.login({
          identificador: '22.222.222-2',
          password: 'Password123!',
        });
      } catch (err: unknown) {
        errorCapturado = err instanceof Error ? err.message : String(err);
      }
    });

    expect(errorCapturado).toContain('Acceso restringido');
    expect(result.current.autenticado).toBe(false);
    expect(cookieUtils.setAuthCookie).not.toHaveBeenCalled();
  });

  it('preserva la cookie sgrai_auth_token si un rol de oficina (ej: ADMIN) accede a /terreno sin destruir su sesión web', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-admin-activo');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-admin-1',
      rut: '22.222.222-2',
      nombre: 'Carlos Admin',
      email: 'admin@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-admin',
        nombre: 'Administrador General',
        codigo: 'ADMIN',
        esAdmin: true, esGlobal: false,
      },
      permisos: ['todo'],
      cuadranteId: null,
      cuadranteNombre: null,
      puedeAccederTerreno: false,
      soloTerreno: false,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.autenticado).toBe(false);
    expect(result.current.unidadActiva).toBe(false);
    expect(cookieUtils.removeAuthCookie).not.toHaveBeenCalled();
  });

  it('finaliza carga sin redirigir cuando un rol de oficina consulta sesión desde /terreno/login', async () => {
    window.history.pushState({}, '', '/terreno/login');
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-admin-activo');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-admin-1',
      rut: '22.222.222-2',
      nombre: 'Carlos Admin',
      email: 'admin@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-admin',
        nombre: 'Administrador General',
        codigo: 'ADMIN',
        esAdmin: true, esGlobal: false,
      },
      permisos: ['todo'],
      cuadranteId: null,
      cuadranteNombre: null,
      puedeAccederTerreno: false,
      soloTerreno: false,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.cargando).toBe(false);
    expect(result.current.autenticado).toBe(false);
    expect(cookieUtils.removeAuthCookie).not.toHaveBeenCalled();
    window.history.pushState({}, '', '/');
  });

  it('valida estrictamente misiones:terreno:verificar sin fallback permisivo y mapea datos de unidad', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-patrulla-activo');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-pat-2',
      rut: '11.222.333-4',
      nombre: 'Patrullero Sin Permiso',
      email: 'pat2@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-pat',
        nombre: 'Patrulla Verificadora',
        codigo: 'PATRULLA_VERIFICADORA',
        esAdmin: false, esGlobal: false,
      },
      permisos: [],
      cuadranteId: 'del-1',
      cuadranteNombre: 'Norte',
      puedeAccederTerreno: true,
      soloTerreno: true,
      unidadId: 'pat-09',
      unidadNombre: 'Patrulla Costa-9',
      unidadActiva: false,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.autenticado).toBe(true);
    expect(result.current.tienePermiso('misiones:terreno:verificar')).toBe(false);
    expect(result.current.tienePermiso('reportes:crear')).toBe(false);
    expect(result.current.usuario?.unidadId).toBe('pat-09');
    expect(result.current.usuario?.unidadNombre).toBe('Patrulla Costa-9');
  });

  it('rechaza estrictamente reportes:crear aunque el usuario posea misiones:terreno:verificar (BUG-H39-PWA-01)', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-patrulla-verificar');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-pat-verificar',
      rut: '12.345.678-9',
      nombre: 'Patrullero Solo Verificar',
      email: 'verificar@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-pat',
        nombre: 'Patrulla Verificadora',
        codigo: 'PATRULLA_VERIFICADORA',
        esAdmin: false, esGlobal: false,
      },
      permisos: ['misiones:terreno:verificar'],
      cuadranteId: 'del-1',
      cuadranteNombre: 'Norte',
      puedeAccederTerreno: true,
      soloTerreno: true,
      unidadId: 'pat-01',
      unidadNombre: 'Patrulla 1',
      unidadActiva: true,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.tienePermiso('misiones:terreno:verificar')).toBe(true);
    expect(result.current.tienePermiso('reportes:crear')).toBe(false);
  });

  it('mapea correctamente unidadActiva=false cuando la patrulla verificadora fue desactivada (H85)', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-patrulla-inactiva');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-patrulla-1',
      rut: '11.111.111-1',
      nombre: 'Juan Patrullero',
      email: 'juan@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-patrulla',
        nombre: 'Patrulla Verificadora',
        codigo: 'PATRULLA_VERIFICADORA',
        esAdmin: false, esGlobal: false,
      },
      permisos: ['misiones:terreno:verificar'],
      cuadranteId: 'del-1',
      cuadranteNombre: 'Valdivia Sur',
      puedeAccederTerreno: true,
      soloTerreno: true,
      unidadId: 'pat-1',
      unidadNombre: 'Patrulla Móvil 01',
      unidadActiva: false,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.autenticado).toBe(true);
    expect(result.current.esPatrulla).toBe(true);
    expect(result.current.usuario?.unidadNombre).toBe('Patrulla Móvil 01');
    expect(result.current.usuario?.unidadActiva).toBe(false);
    expect(result.current.unidadActiva).toBe(false);
  });

  it('mapea correctamente unidadActiva=true cuando la patrulla verificadora está activa (H85)', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-patrulla-activa');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-patrulla-1',
      rut: '11.111.111-1',
      nombre: 'Juan Patrullero',
      email: 'juan@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-patrulla',
        nombre: 'Patrulla Verificadora',
        codigo: 'PATRULLA_VERIFICADORA',
        esAdmin: false, esGlobal: false,
      },
      permisos: ['misiones:terreno:verificar'],
      cuadranteId: 'del-1',
      cuadranteNombre: 'Valdivia Sur',
      puedeAccederTerreno: true,
      soloTerreno: true,
      unidadId: 'pat-1',
      unidadNombre: 'Patrulla Móvil 01',
      unidadActiva: true,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.autenticado).toBe(true);
    expect(result.current.esPatrulla).toBe(true);
    expect(result.current.usuario?.unidadActiva).toBe(true);
    expect(result.current.unidadActiva).toBe(true);
    expect(result.current.tieneUnidadAsignada).toBe(true);
    expect(result.current.estadoAsignacion).toBe('ACTIVA');
  });

  it('detecta estado SIN_ASIGNACION cuando el funcionario no tiene patrulla asignada', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-sin-patrulla');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'user-sin-patrulla-1',
      rut: '12.345.678-9',
      nombre: 'Pedro Sin Asignacion',
      email: 'pedro@valdivia.cl',
      activo: true,
      rol: {
        id: 'rol-patrulla',
        nombre: 'Patrulla Verificadora',
        codigo: 'PATRULLA_VERIFICADORA',
        esAdmin: false, esGlobal: false,
      },
      permisos: ['misiones:terreno:verificar'],
      cuadranteId: 'del-1',
      cuadranteNombre: 'Valdivia Sur',
      puedeAccederTerreno: true,
      soloTerreno: true,
      unidadId: null,
      unidadNombre: null,
      unidadActiva: false,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    expect(result.current.autenticado).toBe(true);
    expect(result.current.esPatrulla).toBe(true);
    expect(result.current.tieneUnidadAsignada).toBe(false);
    expect(result.current.estadoAsignacion).toBe('SIN_ASIGNACION');
    expect(result.current.unidadActiva).toBe(false);
  });

  it('cierra ambos sockets WebSocket al ejecutar logout() (BUG-H40-PWA-01)', async () => {
    vi.mocked(cookieUtils.getAuthCookie).mockReturnValue('token-activo');
    vi.mocked(seguridadService.obtenerUsuarioActivo).mockResolvedValue({
      id: 'usr-1',
      nombre: 'Operador Terreno',
      rut: '12.345.678-9',
      email: 'terreno@munivaldivia.cl',
      activo: true,
      rol: {
        id: 'rol-1',
        codigo: 'CUADRILLA',
        nombre: 'CUADRILLA',
        esAdmin: false, esGlobal: false,
      },
      permisos: ['misiones:terreno:ejecutar'],
      cuadranteId: 'del-1',
      cuadranteNombre: 'Valdivia Sur',
      puedeAccederTerreno: true,
      soloTerreno: true,
      unidadId: 'cuad-1',
      unidadNombre: 'Cuadrilla Alfa',
      unidadActiva: true,
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await act(async () => {
      await result.current.recargarSesion();
    });

    const suppressSpy = vi.spyOn(apiClientModule, 'suppressUnauthorizedSession');

    await act(async () => {
      await result.current.logout();
    });

    expect(suppressSpy).toHaveBeenCalledTimes(1);
    expect(socketClient.desconectarSocket).toHaveBeenCalledTimes(1);
    expect(terrenoSocket.desconectarSocketTerreno).toHaveBeenCalledTimes(1);
    expect(cookieUtils.removeAuthCookie).toHaveBeenCalled();
    suppressSpy.mockRestore();
  });
});
