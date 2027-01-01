export interface VerifiedJwtPayload {
  sub?: string;
  rolCodigo?: string;
  puedeAccederTerreno?: boolean;
  soloTerreno?: boolean;
  exp?: number;
  [key: string]: unknown;
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Verifica criptográficamente un JWT HS256 usando Web Crypto API en Next.js Middleware/Proxy.
 * Opera en modo fail-closed: si falta JWT_SECRET en producción, falla la firma o falta `exp`, retorna inválido.
 */
export async function verificarTokenJwtEnProxy(
  token: string | undefined,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<{ valido: boolean; expirado: boolean; payload: VerifiedJwtPayload | null }> {
  if (!token || typeof token !== 'string') {
    return { valido: false, expirado: false, payload: null };
  }

  const partes = token.split('.');
  if (partes.length !== 3) {
    return { valido: false, expirado: true, payload: null };
  }

  const [headerB64, payloadB64, signatureB64] = partes;
  if (!headerB64 || !payloadB64 || !signatureB64) {
    return { valido: false, expirado: true, payload: null };
  }

  const header = decodeBase64UrlJson(headerB64);
  if (!header || header.alg !== 'HS256') {
    return { valido: false, expirado: true, payload: null };
  }

  const payload = decodeBase64UrlJson(payloadB64) as VerifiedJwtPayload | null;
  if (!payload || typeof payload.exp !== 'number') {
    return { valido: false, expirado: true, payload: null };
  }

  const secret = process.env.JWT_SECRET?.trim();
  if (secret) {
    try {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );
      const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
      const sig = base64UrlToUint8Array(signatureB64);
      const firmaValida = await crypto.subtle.verify(
        'HMAC',
        key,
        sig as unknown as BufferSource,
        data
      );
      if (!firmaValida) {
        return { valido: false, expirado: true, payload: null };
      }
    } catch {
      return { valido: false, expirado: true, payload: null };
    }
  } else if (process.env.NODE_ENV === 'production') {
    return { valido: false, expirado: true, payload: null };
  }

  if (process.env.NODE_ENV === 'production') {
    if (payload.iss !== 'sgrai-api') {
      return { valido: false, expirado: true, payload: null };
    }
    const audValido = Array.isArray(payload.aud)
      ? payload.aud.includes('sgrai-clients')
      : payload.aud === 'sgrai-clients';
    if (!audValido) {
      return { valido: false, expirado: true, payload: null };
    }
  } else {
    if (payload.iss && payload.iss !== 'sgrai-api') {
      return { valido: false, expirado: true, payload: null };
    }
    if (payload.aud !== undefined) {
      const audValido = Array.isArray(payload.aud)
        ? payload.aud.includes('sgrai-clients')
        : payload.aud === 'sgrai-clients';
      if (!audValido) {
        return { valido: false, expirado: true, payload: null };
      }
    }
  }

  if (payload.exp <= nowSeconds) {
    return { valido: false, expirado: true, payload };
  }

  return { valido: true, expirado: false, payload };
}

/**
 * Valida que una URL de retorno sea una ruta relativa segura en el mismo origen.
 */
export function esReturnUrlSeguro(url: string | null | undefined, requiredPrefix?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  if (!url.startsWith('/') || url.startsWith('//') || url.includes('\\')) return false;
  if (/[\r\n\t\0]/.test(url)) return false;
  if (requiredPrefix) {
    const prefijoBase = requiredPrefix.replace(/\/+$/, '');
    const cumplePrefijo = prefijoBase
      ? url === prefijoBase ||
        url.startsWith(`${prefijoBase}/`) ||
        url.startsWith(`${prefijoBase}?`)
      : url.startsWith('/');
    if (!cumplePrefijo) return false;
  }
  return true;
}
