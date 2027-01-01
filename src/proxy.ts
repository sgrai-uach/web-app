import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME } from '@/lib/utils/cookieUtils';
import { verificarTokenJwtEnProxy } from '@/lib/utils/jwtVerifyEdge';

export const UNIFIED_LOGIN_PATH = process.env.NEXT_PUBLIC_LOGIN_URL || '/login';

function obtenerHostsPermitidos(request: NextRequest): Set<string> {
  const hosts = new Set<string>();
  const publicOrigin = process.env.PUBLIC_APP_ORIGIN?.trim();
  if (publicOrigin) {
    try {
      hosts.add(new URL(publicOrigin).host.toLowerCase());
    } catch {
      // Ignorar URL inválida
    }
  }
  const allowedRaw = process.env.ALLOWED_HOSTS?.trim();
  if (allowedRaw) {
    for (const item of allowedRaw.split(',')) {
      const h = item.trim().toLowerCase();
      if (h) hosts.add(h);
    }
  }
  const nextHost = request.nextUrl.host?.trim().toLowerCase();
  if (nextHost) hosts.add(nextHost);
  return hosts;
}

export function resolverOrigenPublico(request: NextRequest): string {
  const publicOrigin = process.env.PUBLIC_APP_ORIGIN?.trim();
  if (publicOrigin) {
    try {
      return new URL(publicOrigin).origin;
    } catch {
      // Continuar a validación de cabeceras
    }
  }

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const hostHeader = request.headers.get('host')?.trim();
  const candidateHost = (forwardedHost || hostHeader || '').toLowerCase();
  const hostsPermitidos = obtenerHostsPermitidos(request);

  if (
    candidateHost &&
    !/[\s/@\\]/.test(candidateHost) &&
    (hostsPermitidos.has(candidateHost) ||
      (process.env.NODE_ENV !== 'production' && candidateHost === hostHeader?.toLowerCase()))
  ) {
    const rawProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const fallbackProto = request.nextUrl.protocol.replace(/:$/, '').toLowerCase();
    const proto =
      rawProto === 'https' || rawProto === 'http'
        ? rawProto
        : fallbackProto === 'https'
          ? 'https'
          : 'http';
    try {
      return new URL(`${proto}://${candidateHost}`).origin;
    } catch {
      return request.nextUrl.origin;
    }
  }
  return request.nextUrl.origin;
}

function construirCspConNonce(nonce: string): string {
  const isProd = process.env.NODE_ENV === 'production';
  const apiOrigin = (() => {
    const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (!raw) return '';
    try {
      return new URL(raw).origin;
    } catch {
      return '';
    }
  })();
  const socketOrigin = (() => {
    const raw = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
    if (!raw) return '';
    try {
      const u = new URL(raw);
      const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${u.origin} ${wsProto}//${u.host}`;
    } catch {
      return '';
    }
  })();

  return [
    "default-src 'self'",
    isProd
      ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
      : `script-src 'self' 'nonce-${nonce}' 'unsafe-eval'`,
    "style-src 'self' 'unsafe-inline'",
    isProd
      ? "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com"
      : "img-src 'self' data: blob: https: http:",
    "font-src 'self' data:",
    isProd
      ? `connect-src 'self' https://*.tile.openstreetmap.org ${apiOrigin} ${socketOrigin}`.trim()
      : "connect-src 'self' https: http: ws: wss:",
    "media-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');
}

function generarNonceCsp(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin);
}

export function decodificarPayloadJwt(
  token?: string
): { rolCodigo?: unknown; puedeAccederTerreno?: unknown; soloTerreno?: unknown; exp?: unknown } | null {
  if (!token) return null;
  try {
    const partes = token.split('.');
    if (partes.length !== 3) return null;
    const base64Url = partes[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload = atob(padded);
    const parsed = JSON.parse(jsonPayload);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as {
      rolCodigo?: unknown;
      puedeAccederTerreno?: unknown;
      soloTerreno?: unknown;
      exp?: unknown;
    };
  } catch {
    return null;
  }
}

/**
 * Evalúa si un JWT está expirado o es estructuralmente inválido en modo fail-closed.
 */
export function esTokenExpirado(
  token?: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): boolean {
  const payload = decodificarPayloadJwt(token);
  if (!payload || typeof payload.exp !== 'number') return true;
  return payload.exp <= nowSeconds;
}

function esRutaPublica(pathname: string): boolean {
  if (
    pathname === '/sw.js' ||
    pathname === '/site.webmanifest' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/manifest.json' ||
    pathname === '/favicon.ico' ||
    pathname.endsWith('.webmanifest')
  ) {
    return true;
  }
  return false;
}

export async function proxy(request: NextRequest) {
  const nonce = generarNonceCsp();
  const cspHeader = construirCspConNonce(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const nextConNonce = () => {
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set('Content-Security-Policy', cspHeader);
    return res;
  };

  const { pathname: rawPathname, search, basePath, searchParams } = request.nextUrl;
  const prefijoTerreno = basePath || '/terreno';
  const pathname = !basePath
    ? rawPathname === '/terreno'
      ? '/'
      : rawPathname.startsWith('/terreno/')
        ? rawPathname.slice('/terreno'.length)
        : rawPathname
    : rawPathname;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const verificacion = token
    ? await verificarTokenJwtEnProxy(token)
    : { valido: false, expirado: false, payload: null };
  const tokenExpirado = Boolean(token && (!verificacion.valido || verificacion.expirado));
  const puedeAccederTerreno =
    verificacion.valido && verificacion.payload?.puedeAccederTerreno === true;

  const origenPublico = resolverOrigenPublico(request);

  // Permitir renderizar /terreno/login cuando no hay token, está expirado, viene por sesión expirada
  // o no posee permiso de acceso a terreno; solo llevar a /terreno si tiene sesión vigente autorizada.
  if (pathname === '/login') {
    if (searchParams.get('motivo') === 'sesion_expirada' || tokenExpirado) {
      const res = nextConNonce();
      if (token) {
        res.cookies.delete(AUTH_COOKIE_NAME);
      }
      return res;
    }

    if (token && puedeAccederTerreno) {
      const res = NextResponse.redirect(new URL(prefijoTerreno, origenPublico));
      res.headers.set('Content-Security-Policy', cspHeader);
      return res;
    }

    return nextConNonce();
  }

  // Rutas públicas de infraestructura PWA
  if (esRutaPublica(pathname)) {
    return nextConNonce();
  }

  // Si no cuenta con token de sesión o está expirado/inválido, redirigir a /terreno/login en el mismo origen
  if (!token || !verificacion.valido || tokenExpirado) {
    const fullPath = `${prefijoTerreno}${pathname === '/' ? '' : pathname}${search}`;
    const returnUrl = encodeURIComponent(fullPath);
    const motivoParam = tokenExpirado ? 'motivo=sesion_expirada&' : '';
    const loginUrl = new URL(
      `${prefijoTerreno}/login?${motivoParam}returnUrl=${returnUrl}`,
      origenPublico
    );
    const res = NextResponse.redirect(loginUrl);
    res.headers.set('Content-Security-Policy', cspHeader);
    if (tokenExpirado) {
      res.cookies.delete(AUTH_COOKIE_NAME);
    }
    return res;
  }

  // Si la sesión vigente no posee permiso de acceso a terreno, llevar a /terreno/login sin borrar su cookie de sgrai-web
  if (!puedeAccederTerreno) {
    const fullPath = `${prefijoTerreno}${pathname === '/' ? '' : pathname}${search}`;
    const returnUrl = encodeURIComponent(fullPath);
    const loginUrl = new URL(
      `${prefijoTerreno}/login?motivo=sin_permiso_terreno&returnUrl=${returnUrl}`,
      origenPublico
    );
    const res = NextResponse.redirect(loginUrl);
    res.headers.set('Content-Security-Policy', cspHeader);
    return res;
  }

  return nextConNonce();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
