import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';
import { AUTH_COOKIE_NAME } from '@/lib/utils/cookieUtils';

function crearJwtMock(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.signature`;
}

describe('proxy middleware (sgrai-pwa)', () => {
  it('redirige a /terreno/login cuando no hay cookie en /terreno', () => {
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno');
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?returnUrl=%2Fterreno'
    );
  });

  it('redirige a /terreno/login?motivo=sesion_expirada y elimina la cookie cuando el JWT expiró', () => {
    const expiredToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
    });

    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?motivo=sesion_expirada&returnUrl=%2Fterreno'
    );
    expect(res.cookies.get(AUTH_COOKIE_NAME)?.value).toBe('');
  });

  it('permite renderizar /terreno/login (200) y elimina cookie cuando el JWT expiró', () => {
    const expiredToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno/login', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
    });

    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.cookies.get(AUTH_COOKIE_NAME)?.value).toBe('');
  });

  it('no rebota a /terreno si /terreno/login recibe motivo=sesion_expirada con cookie residual', () => {
    const validToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const req = new NextRequest(
      'https://sgrai.inf.uach.cl/terreno/login?motivo=sesion_expirada',
      { headers: { cookie: `${AUTH_COOKIE_NAME}=${validToken}` } }
    );

    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.cookies.get(AUTH_COOKIE_NAME)?.value).toBe('');
  });

  it('redirige a /terreno/login?motivo=rol_no_terreno sin borrar cookie cuando accede un rol de oficina a /terreno', () => {
    const adminToken = crearJwtMock({
      sub: 'u-adm',
      rolCodigo: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${adminToken}` },
    });

    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?motivo=rol_no_terreno&returnUrl=%2Fterreno'
    );
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('permite renderizar /terreno/login (200) sin borrar cookie cuando hay sesión vigente de rol de oficina', () => {
    const adminToken = crearJwtMock({
      sub: 'u-adm',
      rolCodigo: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno/login?motivo=rol_no_terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${adminToken}` },
    });

    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('permite acceso (200) a /terreno y redirige /terreno/login -> /terreno con JWT vigente de PATRULLA_VERIFICADORA', () => {
    const patrullaToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const reqHome = new NextRequest('https://sgrai.inf.uach.cl/terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${patrullaToken}` },
    });
    expect(proxy(reqHome).status).toBe(200);

    const reqLogin = new NextRequest('https://sgrai.inf.uach.cl/terreno/login', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${patrullaToken}` },
    });
    const resLogin = proxy(reqLogin);
    expect(resLogin.status).toBe(307);
    expect(resLogin.headers.get('location')).toBe('https://sgrai.inf.uach.cl/terreno');
  });
});
