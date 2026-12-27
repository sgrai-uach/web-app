import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoginRedirectPage from '../page';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

let mockAutenticado = false;
let mockCargando = false;
let mockUsuario: unknown = null;
const mockLogin = vi.fn();

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    cargando: mockCargando,
    autenticado: mockAutenticado,
    usuario: mockUsuario,
    login: mockLogin,
  }),
}));

describe('Pantalla LoginRedirectPage (Redirección a Login Unificado /login)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAutenticado = false;
    mockCargando = false;
    mockUsuario = null;
    window.history.replaceState(null, '', '/');
  });

  it('muestra estado de redirección y envía al portal de login unificado (/login?returnUrl=%2Fterreno) cuando no hay sesión', async () => {
    render(<LoginRedirectPage />);

    expect(screen.getByText('SGRAI')).toBeInTheDocument();
    expect(screen.getByText('DGRD VALDIVIA')).toBeInTheDocument();
    expect(
      screen.getByRole('status')
    ).toHaveTextContent(/redirigiendo al portal de autenticación institucional/i);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/login?returnUrl=%2Fterreno');
    });
  });

  it('redirige a la pantalla de inicio (/) si el usuario ya está autenticado como PATRULLA_VERIFICADORA', async () => {
    mockAutenticado = true;
    mockUsuario = {
      id: 'p-1',
      nombre: 'Líder Patrulla',
      rolCodigo: 'PATRULLA_VERIFICADORA',
    };

    render(<LoginRedirectPage />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('redirige a la pantalla de inicio (/) si el usuario ya está autenticado como DELEGADO_CUADRILLA', async () => {
    mockAutenticado = true;
    mockUsuario = {
      id: 'c-1',
      nombre: 'Delegado Cuadrilla',
      rolCodigo: 'DELEGADO_CUADRILLA',
    };

    render(<LoginRedirectPage />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('redirige a la pantalla de inicio (/) tras iniciar sesión desde el formulario sin returnUrl', async () => {
    mockLogin.mockResolvedValueOnce({
      id: 'p-1',
      nombre: 'Líder Patrulla',
      rolCodigo: 'PATRULLA_VERIFICADORA',
    });

    render(<LoginRedirectPage />);

    fireEvent.change(screen.getByLabelText(/Identificador/i), {
      target: { value: 'patrulla@valdivia.cl' },
    });
    fireEvent.change(screen.getByLabelText(/^Contraseña/i), {
      target: { value: 'ClaveSegura123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        identificador: 'patrulla@valdivia.cl',
        password: 'ClaveSegura123!',
      });
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('resuelve returnUrl=/terreno a (/) y respeta un returnUrl profundo válido', async () => {
    window.history.replaceState(null, '', '/terreno/login?returnUrl=%2Fterreno');
    mockAutenticado = true;
    mockUsuario = {
      id: 'p-1',
      nombre: 'Líder Patrulla',
      rolCodigo: 'PATRULLA_VERIFICADORA',
    };

    const { rerender } = render(<LoginRedirectPage />);
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });

    mockPush.mockClear();
    window.history.replaceState(
      null,
      '',
      '/terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones%2Fm-123'
    );
    rerender(<LoginRedirectPage />);
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/patrulla/misiones/m-123');
    });
  });
});
