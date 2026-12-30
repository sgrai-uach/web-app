import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { io } from 'socket.io-client';
import {
  conectarSocketTerreno,
  desconectarSocketTerreno,
} from '@/lib/socket/terrenoSocket';
import { useTerrenoSocket } from '@/hooks/useTerrenoSocket';
import * as offlineQueue from '@/services/offlineQueue';
import { handleUnauthorizedSession } from '@/lib/api/client';
import { loginUsuario } from '@/services/seguridadService';
import apiClient from '@/lib/api/client';

const mockSocket = {
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  disconnect: vi.fn(),
  connected: true,
  auth: {},
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket),
}));

const mockUseAuth = vi.fn();
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('Regresión Ciberseguridad web-app/ (Informe PCG 2 y Sockets HttpOnly)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    desconectarSocketTerreno();
  });

  it('conectarSocketTerreno(null) usa withCredentials: true sin exigir auth.token', () => {
    const socket = conectarSocketTerreno(null);
    expect(socket).toBeDefined();
    expect(io).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        withCredentials: true,
      })
    );
    const opts = vi.mocked(io).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(opts.auth).toEqual({ client: 'terreno' });
  });

  it('useTerrenoSocket conecta y se suscribe a sala operativa cuando token === null (cookie HttpOnly)', () => {
    mockUseAuth.mockReturnValue({
      usuario: {
        id: '00000000-0000-4000-8000-000000000020',
        unidadId: '40000000-0000-4000-8000-000000000001',
      },
      token: null,
      recargarSesion: vi.fn(),
      esCuadrilla: false,
    });

    renderHook(() => useTerrenoSocket());

    expect(io).toHaveBeenCalledTimes(1);
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'join',
      'patrulla:40000000-0000-4000-8000-000000000001'
    );
  });

  it('handleUnauthorizedSession purga almacenamiento offline (IndexedDB) en 401', () => {
    const spyOffline = vi
      .spyOn(offlineQueue, 'limpiarAlmacenamientoOffline')
      .mockResolvedValueOnce(undefined);

    handleUnauthorizedSession();
    expect(spyOffline).toHaveBeenCalledTimes(1);
  });

  it('loginUsuario opera correctamente sin token en JSON (cookie HttpOnly)', async () => {
    const postSpy = vi.spyOn(apiClient, 'POST').mockResolvedValueOnce({
      data: {
        data: {
          tipoSesion: 'cookie',
          expiraEn: '2026-12-20T12:00:00.000Z',
          usuario: {
            id: '00000000-0000-4000-8000-000000000020',
            rut: '22222222-2',
            nombre: 'Patrulla Alfa',
            email: 'patrulla@valdivia.cl',
            rolId: '20000000-0000-4000-8000-000000000004',
            rolNombre: 'Patrulla Verificadora',
            rolCodigo: 'PATRULLA_VERIFICADORA',
            cuadranteId: null,
            permisos: ['misiones:terreno:verificar'],
          },
        },
      },
      error: undefined,
      response: new Response(null, { status: 200 }),
    } as never);

    const res = await loginUsuario({
      identificador: 'patrulla@valdivia.cl',
      password: 'PasswordSegura123!',
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(res.token).toBeUndefined();
    expect(res.usuario.rolCodigo).toBe('PATRULLA_VERIFICADORA');
  });
});
