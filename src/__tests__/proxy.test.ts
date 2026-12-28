import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';
import { AUTH_COOKIE_NAME } from '@/lib/utils/cookieUtils';

function crearJwtMock(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      ...payload,
    })
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.signature`;
}

describe('proxy middleware (sgrai-pwa)', () => {
  it('redirige a /terreno/login cuando no hay cookie en /terreno', async () => {
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno');
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?returnUrl=%2Fterreno'
    );
  });

  it('redirige a /terreno/login?motivo=sesion_expirada y elimina la cookie cuando el JWT expiró', async () => {
    const expiredToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
    });

    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?motivo=sesion_expirada&returnUrl=%2Fterreno'
    );
    expect(res.cookies.get(AUTH_COOKIE_NAME)?.value).toBe('');
  });

  it('permite renderizar /terreno/login (200) y elimina cookie cuando el JWT expiró', async () => {
    const expiredToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno/login', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
    });

    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(res.cookies.get(AUTH_COOKIE_NAME)?.value).toBe('');
  });

  it('no rebota a /terreno si /terreno/login recibe motivo=sesion_expirada con cookie residual', async () => {
    const validToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const req = new NextRequest(
      'https://sgrai.inf.uach.cl/terreno/login?motivo=sesion_expirada',
      { headers: { cookie: `${AUTH_COOKIE_NAME}=${validToken}` } }
    );

    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(res.cookies.get(AUTH_COOKIE_NAME)?.value).toBe('');
  });

  it('redirige a /terreno/login?motivo=sin_permiso_terreno sin borrar cookie cuando accede un usuario sin permiso a /terreno', async () => {
    const adminToken = crearJwtMock({
      sub: 'u-adm',
      rolCodigo: 'ADMIN',
      puedeAccederTerreno: false,
      soloTerreno: false,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${adminToken}` },
    });

    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sgrai.inf.uach.cl/terreno/login?motivo=sin_permiso_terreno&returnUrl=%2Fterreno'
    );
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('permite renderizar /terreno/login (200) sin borrar cookie cuando hay sesión vigente sin permiso de terreno', async () => {
    const adminToken = crearJwtMock({
      sub: 'u-adm',
      rolCodigo: 'ADMIN',
      puedeAccederTerreno: false,
      soloTerreno: false,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const req = new NextRequest('https://sgrai.inf.uach.cl/terreno/login?motivo=sin_permiso_terreno', {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${adminToken}` },
    });

    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('permite acceso (200) a /terreno y redirige /terreno/login -> /terreno con JWT vigente autorizado (patrulla o brigadista/custom)', async () => {
    const patrullaToken = crearJwtMock({
      sub: 'u-pat',
      rolCodigo: 'BRIGADISTA',
      puedeAccederTerreno: true,
      soloTerreno: true,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const resApp = await proxy(
      new NextRequest('https://sgrai.inf.uach.cl/terreno', {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${patrullaToken}` },
      })
    );
    expect(resApp.status).toBe(200);

    const resLogin = await proxy(
      new NextRequest('https://sgrai.inf.uach.cl/terreno/login', {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${patrullaToken}` },
      })
    );
    expect(resLogin.status).toBe(307);
    expect(resLogin.headers.get('location')).toBe('https://sgrai.inf.uach.cl/terreno');
  });
});
