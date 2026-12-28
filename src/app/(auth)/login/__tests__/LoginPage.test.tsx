import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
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

describe('Pantalla LoginRedirectPage (Redirección a Inicio / y Login Unificado)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAutenticado = false;
    mockCargando = false;
    mockUsuario = null;
    mockLogin.mockReset();
    window.history.pushState({}, '', '/');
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

  it('redirige a Inicio (/) por defecto si el usuario ya está autenticado con capacidades de patrulla', async () => {
    mockAutenticado = true;
    mockUsuario = {
      id: 'p-1',
      nombre: 'Líder Patrulla',
      rolCodigo: 'CUSTOM_PATRULLA',
      unidadTipo: 'PATRULLA',
      permisos: ['terreno:app:acceder', 'terreno:patrulla:asignable'],
    };

    render(<LoginRedirectPage />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('redirige a Inicio (/) por defecto si el usuario ya está autenticado con capacidades de cuadrilla', async () => {
    mockAutenticado = true;
    mockUsuario = {
      id: 'c-1',
      nombre: 'Brigadista Cuadrilla',
      rolCodigo: 'BRIGADISTA',
      unidadTipo: 'CUADRILLA',
      permisos: ['terreno:app:acceder', 'terreno:cuadrilla:asignable'],
    };

    render(<LoginRedirectPage />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('redirige a Inicio (/) al iniciar sesión con returnUrl=/terreno en entorno standalone', async () => {
    window.history.pushState({}, '', '/terreno/login?returnUrl=%2Fterreno');
    mockLogin.mockResolvedValue({
      id: 'p-1',
      nombre: 'Líder Patrulla',
      unidadTipo: 'PATRULLA',
      permisos: ['terreno:app:acceder'],
    });

    render(<LoginRedirectPage />);

    fireEvent.change(screen.getByLabelText(/Identificador/i), {
      target: { value: 'mpatrullero@valdivia.cl' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), {
      target: { value: 'Secreta123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('respeta deep-link seguro dentro de /terreno/ al iniciar sesión', async () => {
    window.history.pushState(
      {},
      '',
      '/terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones%2Fmis-1'
    );
    mockLogin.mockResolvedValue({
      id: 'p-1',
      nombre: 'Líder Patrulla',
      unidadTipo: 'PATRULLA',
      permisos: ['terreno:app:acceder'],
    });

    render(<LoginRedirectPage />);

    fireEvent.change(screen.getByLabelText(/Identificador/i), {
      target: { value: 'mpatrullero@valdivia.cl' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), {
      target: { value: 'Secreta123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/patrulla/misiones/mis-1');
    });
  });

  it.each([
    '//evil.com',
    '/terreno-evil',
    '/terreno/login',
    '/terreno//evil.com',
  ])('cae a Inicio (/) cuando returnUrl es inválido o inseguro (%s)', async (unsafeReturnUrl) => {
    window.history.pushState(
      {},
      '',
      `/terreno/login?returnUrl=${encodeURIComponent(unsafeReturnUrl)}`
    );
    mockLogin.mockResolvedValue({
      id: 'p-1',
      nombre: 'Líder Patrulla',
      unidadTipo: 'PATRULLA',
      permisos: ['terreno:app:acceder'],
    });

    render(<LoginRedirectPage />);

    fireEvent.change(screen.getByLabelText(/Identificador/i), {
      target: { value: 'mpatrullero@valdivia.cl' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), {
      target: { value: 'Secreta123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });
});
