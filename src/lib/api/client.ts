import createClient from 'openapi-fetch';
import type { paths } from '@/types/api-generated';
import { removeAuthCookie } from '@/lib/utils/cookieUtils';
import { limpiarAlmacenamientoOffline } from '@/services/offlineQueue';

let sesionExpiradaEnCurso = false;
let cierreSesionIntencional = false;

export function suppressUnauthorizedSession(): void {
  cierreSesionIntencional = true;
}

export function resetUnauthorizedSessionState(): void {
  sesionExpiradaEnCurso = false;
  cierreSesionIntencional = false;
}

export async function purgarAlmacenamientoSensiblePwa(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if (window.sessionStorage) {
      window.sessionStorage.clear();
    }
  } catch {
    // Ignorar
  }

  try {
    if (window.localStorage) {
      const clavesABorrar: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (
          k &&
          (k.startsWith('sgrai_') ||
            k.startsWith('historial_unidades_') ||
            k === 'token')
        ) {
          clavesABorrar.push(k);
        }
      }
      for (const k of clavesABorrar) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignorar
  }

  try {
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      navigator.serviceWorker?.controller
    ) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_AUTH_CACHES' });
      await Promise.race([
        new Promise((resolve) => setTimeout(resolve, 1500)),
        navigator.serviceWorker.ready.then((reg) => {
          reg.active?.postMessage({ type: 'CLEAR_AUTH_CACHES' });
        }),
      ]);
    }
  } catch {
    // Ignorar
  }
}

export function extractUserIdFromJwt(_token: string): string | null {
  void _token;
  return null;
}

export function handleUnauthorizedSession() {
  if (
    typeof window === 'undefined' ||
    sesionExpiradaEnCurso ||
    cierreSesionIntencional
  ) {
    return;
  }

  const pathname = window.location.pathname;
  if (pathname.startsWith('/login') || pathname.startsWith('/terreno/login')) {
    return;
  }

  sesionExpiradaEnCurso = true;
  removeAuthCookie();

  const purgePwaPromise = purgarAlmacenamientoSensiblePwa();
  const purgeOfflinePromise = limpiarAlmacenamientoOffline();

  const redirigir = () => {
    const returnUrl = encodeURIComponent(pathname + window.location.search);
    const loginPath = pathname.startsWith('/terreno')
      ? '/terreno/login'
      : '/login';
    try {
      const loginUrl = new URL(
        `${loginPath}?motivo=sesion_expirada&returnUrl=${returnUrl}`,
        window.location.origin
      ).toString();
      window.location.assign(loginUrl);
    } catch {
      // Ignorar excepciones en entornos jsdom
    }
  };

  if (process.env.NODE_ENV === 'test') {
    void (async () => {
      try {
        const [{ desconectarSocket }, { desconectarSocketTerreno }] = await Promise.all([
          import('@/lib/socket/socketClient').catch(() => ({ desconectarSocket: () => {} })),
          import('@/lib/socket/terrenoSocket').catch(() => ({ desconectarSocketTerreno: () => {} })),
        ]);
        desconectarSocket();
        desconectarSocketTerreno();
      } catch {
        // Ignorar
      }
      await Promise.allSettled([purgePwaPromise, purgeOfflinePromise]);
    })();
    redirigir();
    return;
  }

  void (async () => {
    try {
      const [{ desconectarSocket }, { desconectarSocketTerreno }] = await Promise.all([
        import('@/lib/socket/socketClient').catch(() => ({ desconectarSocket: () => {} })),
        import('@/lib/socket/terrenoSocket').catch(() => ({ desconectarSocketTerreno: () => {} })),
      ]);
      desconectarSocket();
      desconectarSocketTerreno();
    } catch {
      // Ignorar
    }
    await Promise.race([
      Promise.allSettled([purgePwaPromise, purgeOfflinePromise]),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ]);
    redirigir();
  })();
}

function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'test') {
    return '';
  }
  return (
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:4001'
  );
}

const apiClient = createClient<paths>({
  baseUrl: resolveApiBaseUrl(),
  credentials: 'include',
});

apiClient.use({
  async onRequest({ request }) {
    if (request.headers.get('x-user-id') !== null) {
      request.headers.delete('x-user-id');
    }
    request.headers.set('X-Auth-Client', 'terreno');
    return request;
  },
  async onResponse({ response }) {
    if (response.status === 401) {
      handleUnauthorizedSession();
    }
    return response;
  },
});

export default apiClient;
