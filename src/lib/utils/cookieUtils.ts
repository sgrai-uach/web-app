/**
 * Utilidades para gestión de sesión en sgrai-pwa.
 * La cookie `sgrai_terreno_auth_token` es emitida exclusivamente por sgrai-api como HttpOnly;
 * desde JavaScript del navegador no se lee ni se escribe el JWT (PCG-01 / H-02).
 */

export const AUTH_COOKIE_NAME = 'sgrai_terreno_auth_token';

export function setAuthCookie(_token: string, _expiraEn?: string): void {
  // No-op intencional: el backend emite la cookie HttpOnly en Set-Cookie.
  void _token;
  void _expiraEn;
}

export function getAuthCookie(): string | null {
  return null;
}

export function removeAuthCookie(): void {
  if (typeof document === 'undefined') return;
  let cookieString = `${AUTH_COOKIE_NAME}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;

  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    cookieString += '; Secure';
  }

  document.cookie = cookieString;
}
