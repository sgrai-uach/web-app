import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME } from '@/lib/utils/cookieUtils';
import { verificarTokenJwtEnProxy } from '@/lib/utils/jwtVerifyEdge';
import { proxy } from '@/proxy';
import {
  handleUnauthorizedSession,
  resetUnauthorizedSessionState,
  suppressUnauthorizedSession,
} from '@/lib/api/client';

const TEST_JWT_SECRET = 'secreto-prueba-pwa-minimo-32-caracteres-123456';

function firmarTokenPwa(claims: {
  rolCodigo: string;
  iss?: string;
  aud?: string;
}): string {
  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({
    sub: '00000000-0000-4000-8000-000000000022',
    rolCodigo: claims.rolCodigo,
    rolNombre: claims.rolCodigo,
    rolId: '20000000-0000-4000-8000-000000000004',
    cuadranteId: null,
    ver: 1,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...(claims.iss ? { iss: claims.iss } : {}),
    ...(claims.aud ? { aud: claims.aud } : {}),
  });
  const sig = createHmac('sha256', TEST_JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

describe('Regresión Aislamiento de Cookies, Proxy y JWT en sgrai-pwa', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    resetUnauthorizedSessionState();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetUnauthorizedSessionState();
  });

  it('usa sgrai_terreno_auth_token como cookie exclusiva de sgrai-pwa', () => {
    expect(AUTH_COOKIE_NAME).toBe('sgrai_terreno_auth_token');
  });

  it('proxy usa x-forwarded-proto y x-forwarded-host para evitar redirecciones a grupo1_pwa:7001', async () => {
    process.env.ALLOWED_HOSTS = 'sgrai.inf.uach.cl';
    const req = new NextRequest('http://grupo1_pwa:7001/terreno/patrulla/misiones', {
      headers: {
        host: 'grupo1_pwa:7001',
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'sgrai.inf.uach.cl',
      },
    });
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones'
    );

    const reqNoPermitido = new NextRequest('http://grupo1_pwa:7001/terreno/patrulla/misiones', {
      headers: {
        host: 'grupo1_pwa:7001',
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'evil.example',
      },
    });
    const resNoPermitido = await proxy(reqNoPermitido);
    expect(resNoPermitido.status).toBe(307);
    expect(resNoPermitido.headers.get('location')).not.toContain('evil.example');
  });

  it('verificarTokenJwtEnProxy rechaza tokens con iss o aud inválidos', async () => {
    const tokenOk = firmarTokenPwa({
      rolCodigo: 'PATRULLA_VERIFICADORA',
      iss: 'sgrai-api',
      aud: 'sgrai-clients',
    });
    expect((await verificarTokenJwtEnProxy(tokenOk)).valido).toBe(true);

    const tokenIssMalo = firmarTokenPwa({
      rolCodigo: 'PATRULLA_VERIFICADORA',
      iss: 'otro-emisor',
      aud: 'sgrai-clients',
    });
    expect((await verificarTokenJwtEnProxy(tokenIssMalo)).valido).toBe(false);

    const tokenAudMalo = firmarTokenPwa({
      rolCodigo: 'PATRULLA_VERIFICADORA',
      iss: 'sgrai-api',
      aud: 'otra-audiencia',
    });
    expect((await verificarTokenJwtEnProxy(tokenAudMalo)).valido).toBe(false);
  });

  it('handleUnauthorizedSession no queda bloqueado tras un 401 en /terreno/login y se resetea tras login', () => {
    window.history.pushState({}, '', '/terreno/login');
    const assignSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...window.location,
        pathname: '/terreno/login',
        search: '',
        origin: 'http://localhost:3000',
        assign: assignSpy,
      },
    });

    handleUnauthorizedSession();
    expect(assignSpy).not.toHaveBeenCalled();

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...window.location,
        pathname: '/terreno/patrulla/misiones',
        search: '',
        origin: 'http://localhost:3000',
        assign: assignSpy,
      },
    });

    handleUnauthorizedSession();
    expect(assignSpy).toHaveBeenCalledTimes(1);

    resetUnauthorizedSessionState();
    handleUnauthorizedSession();
    expect(assignSpy).toHaveBeenCalledTimes(2);
  });

  it('suppressUnauthorizedSession impide redirección a sesion_expirada ante 401 durante logout intencional', () => {
    resetUnauthorizedSessionState();
    const assignSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...window.location,
        pathname: '/terreno/perfil',
        search: '',
        origin: 'http://localhost:3000',
        assign: assignSpy,
      },
    });

    suppressUnauthorizedSession();
    handleUnauthorizedSession();
    expect(assignSpy).not.toHaveBeenCalled();

    resetUnauthorizedSessionState();
    handleUnauthorizedSession();
    expect(assignSpy).toHaveBeenCalledTimes(1);
    expect(assignSpy).toHaveBeenCalledWith(
      expect.stringContaining('motivo=sesion_expirada')
    );
  });
});
