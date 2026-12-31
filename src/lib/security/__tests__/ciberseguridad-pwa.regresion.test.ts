import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { escapeHtml } from '@/lib/maps/cuadrantePatterns';
import { proxy, resolverOrigenPublico } from '@/proxy';
import {
  esReturnUrlSeguro,
  verificarTokenJwtEnProxy,
} from '@/lib/utils/jwtVerifyEdge';
import { resolverUrlEvidencia } from '@/components/misiones/CargaEvidenciaCard';

function toBase64Url(obj: Record<string, unknown>): string {
  const json = JSON.stringify(obj);
  return Buffer.from(json, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

describe('Regresión de Ciberseguridad sgrai-pwa', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllEnvs();
  });

  it('escapa payloads XSS en escapeHtml para etiquetas Leaflet L.divIcon', () => {
    const payload = '<img src=x onerror="alert(1)">';
    const escaped = escapeHtml(payload);
    expect(escaped).not.toContain('<img');
    expect(escaped).toContain('&lt;img');
  });

  it('bloquea Host Header Injection en resolverOrigenPublico', () => {
    vi.stubEnv('NODE_ENV', 'production');
    process.env.PUBLIC_APP_ORIGIN = 'https://sgrai.valdivia.cl';

    const req = new NextRequest('http://localhost:7001/terreno/login', {
      headers: {
        'x-forwarded-host': 'evil.attacker.com',
        'x-forwarded-proto': 'http',
      },
    });
    expect(resolverOrigenPublico(req)).toBe('https://sgrai.valdivia.cl');
  });

  it('emite CSP con nonce dinámico y sin ws:/wss: comodín en producción', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const req = new NextRequest('http://localhost:7001/terreno/login');
    const res = await proxy(req);
    const csp = res.headers.get('Content-Security-Policy') ?? '';

    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).not.toMatch(/connect-src[^;]*\bws:\b/);
    expect(csp).not.toMatch(/connect-src[^;]*\bwss:\b/);
  });

  it('exige iss=sgrai-api y aud=sgrai-clients en producción dentro de verificarTokenJwtEnProxy', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const secret = 'secreto-pwa-test-min-32-chars-valdivia-2026';
    process.env.JWT_SECRET = secret;

    const header = toBase64Url({ alg: 'HS256', typ: 'JWT' });
    const payloadSinIssAud = toBase64Url({
      sub: 'user-1',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sigBuf = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`${header}.${payloadSinIssAud}`)
    );
    const sigB64 = Buffer.from(sigBuf)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');

    const res = await verificarTokenJwtEnProxy(`${header}.${payloadSinIssAud}.${sigB64}`);
    expect(res.valido).toBe(false);
  });

  it('valida límite de segmento en esReturnUrlSeguro y bloquea //evil.com en resolverUrlEvidencia', () => {
    expect(esReturnUrlSeguro('/terreno/misiones', '/terreno')).toBe(true);
    expect(esReturnUrlSeguro('/terreno-fake', '/terreno')).toBe(false);
    expect(resolverUrlEvidencia('//evil.com/archivo.jpg')).toBe('');
    expect(resolverUrlEvidencia('https://evil.com/archivo.jpg')).toBe('');
    expect(resolverUrlEvidencia('/uploads/evidencia/ok.webp')).toBe('/uploads/evidencia/ok.webp');
  });
});
