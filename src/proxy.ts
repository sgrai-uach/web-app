import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME } from '@/lib/utils/cookieUtils';
import { verificarTokenJwtEnProxy } from '@/lib/utils/jwtVerifyEdge';

export const UNIFIED_LOGIN_PATH = process.env.NEXT_PUBLIC_LOGIN_URL || '/login';

export function resolverOrigenPublico(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.trim();
  if (host) {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto = forwardedProto || request.nextUrl.protocol.replace(/:$/, '') || 'http';
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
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
      const res = NextResponse.next();
      if (token) {
        res.cookies.delete(AUTH_COOKIE_NAME);
      }
      return res;
    }

    if (token && puedeAccederTerreno) {
      return NextResponse.redirect(new URL(prefijoTerreno, origenPublico));
    }

    return NextResponse.next();
  }

  // Rutas públicas de infraestructura PWA
  if (esRutaPublica(pathname)) {
    return NextResponse.next();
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
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
