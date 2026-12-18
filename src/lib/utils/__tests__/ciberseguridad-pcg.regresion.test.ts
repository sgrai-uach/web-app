import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { verificarTokenJwtEnProxy, esReturnUrlSeguro } from '@/lib/utils/jwtVerifyEdge';
import { esTokenExpirado } from '@/proxy';
import { resolverUrlEvidencia } from '@/components/misiones/CargaEvidenciaCard';
import { setAuthCookie, getAuthCookie, removeAuthCookie } from '@/lib/utils/cookieUtils';
import { purgarAlmacenamientoSensiblePwa } from '@/lib/api/client';

async function firmarJwtHs256(
  payload: Record<string, unknown>,
  secret: string
): Promise<string> {
  const encodeB64Url = (obj: unknown) => {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const headerB64 = encodeB64Url({ alg: 'HS256', typ: 'JWT' });
  const payloadB64 = encodeB64Url(payload);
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
    new TextEncoder().encode(`${headerB64}.${payloadB64}`)
  );
  let sigBin = '';
  for (const b of new Uint8Array(sigBuf)) sigBin += String.fromCharCode(b);
  const sigB64 = btoa(sigBin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${headerB64}.${payloadB64}.${sigB64}`;
}

describe('Regresión de Ciberseguridad PCG-CIB-001 (web-app PWA)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  describe('PCG-01 / N-01: Verificación criptográfica de JWT en proxy (fail-closed)', () => {
    it('acepta JWT HS256 válido y rechaza firma adulterada o falta de exp', async () => {
      process.env.JWT_SECRET = 'secreto-pwa-pruebas-hs256-123456';
      const now = Math.floor(Date.now() / 1000);
      const tokenValido = await firmarJwtHs256(
        { sub: 'patrulla-1', rolCodigo: 'PATRULLA_VERIFICADORA', exp: now + 300 },
        process.env.JWT_SECRET
      );
      const tokenInvalido = await firmarJwtHs256(
        { sub: 'patrulla-1', rolCodigo: 'PATRULLA_VERIFICADORA', exp: now + 300 },
        'otro-secreto'
      );

      expect((await verificarTokenJwtEnProxy(tokenValido, now)).valido).toBe(true);
      expect((await verificarTokenJwtEnProxy(tokenInvalido, now)).valido).toBe(false);
      expect(esTokenExpirado('token-corrupto')).toBe(true);
      expect(esTokenExpirado(undefined)).toBe(true);
    });
  });

  describe('Open Redirect & XSS en Evidencia PWA', () => {
    it('esReturnUrlSeguro bloquea rutas fuera de /terreno/ o protocol-relative', () => {
      expect(esReturnUrlSeguro('//evil.com', '/terreno/')).toBe(false);
      expect(esReturnUrlSeguro('/\\evil.com', '/terreno/')).toBe(false);
      expect(esReturnUrlSeguro('/gestion', '/terreno/')).toBe(false);
      expect(esReturnUrlSeguro('/terreno/patrulla/misiones', '/terreno/')).toBe(true);
    });

    it('resolverUrlEvidencia bloquea data:image/svg+xml, data:text/html y javascript:', () => {
      expect(resolverUrlEvidencia('javascript:alert(1)')).toBe('');
      expect(resolverUrlEvidencia('data:image/svg+xml,<svg onload=alert(1)/>')).toBe('');
      expect(resolverUrlEvidencia('data:text/html,<script>alert(1)</script>')).toBe('');
      expect(resolverUrlEvidencia('data:image/png;base64,iVBORw0KGgo=')).toBe(
        'data:image/png;base64,iVBORw0KGgo='
      );
      expect(resolverUrlEvidencia('/uploads/evidencia/test.jpg')).toBe(
        '/uploads/evidencia/test.jpg'
      );
    });
  });

  describe('H-02 / PCG-01: Cookie HttpOnly y purga de almacenamiento offline', () => {
    it('setAuthCookie y getAuthCookie no almacenan JWT en JS', () => {
      setAuthCookie('jwt.secreto');
      expect(getAuthCookie()).toBeNull();
      removeAuthCookie();
    });

    it('purgarAlmacenamientoSensiblePwa limpia claves sgrai_, historial_unidades_ y sessionStorage', async () => {
      localStorage.setItem('sgrai_evaluaciones_mision_v1', '{"m1":{}}');
      localStorage.setItem('historial_unidades_u1', '[]');
      sessionStorage.setItem('sgrai_usuario_sesion', '{"id":"u1"}');

      await purgarAlmacenamientoSensiblePwa();

      expect(localStorage.getItem('sgrai_evaluaciones_mision_v1')).toBeNull();
      expect(localStorage.getItem('historial_unidades_u1')).toBeNull();
      expect(sessionStorage.getItem('sgrai_usuario_sesion')).toBeNull();
    });
  });
});
