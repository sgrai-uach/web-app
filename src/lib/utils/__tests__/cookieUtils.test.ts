import { describe, it, expect, beforeEach } from 'vitest';
import {
  setAuthCookie,
  getAuthCookie,
  removeAuthCookie,
  AUTH_COOKIE_NAME,
} from '../cookieUtils';

describe('Utilidades de cookie de autenticación (cookieUtils HttpOnly)', () => {
  beforeEach(() => {
    document.cookie = `${AUTH_COOKIE_NAME}=; max-age=0; path=/`;
  });

  it('no almacena ni expone el token JWT en JS (HttpOnly)', () => {
    setAuthCookie('jwt-token-prueba-123');
    expect(getAuthCookie()).toBeNull();
  });

  it('elimina la cookie sin errores al invocar removeAuthCookie', () => {
    removeAuthCookie();
    expect(getAuthCookie()).toBeNull();
  });
});
