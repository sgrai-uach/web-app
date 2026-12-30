import type { components } from '@/types/api-generated';

export type CuadranteLimiteItem = components['schemas']['CuadranteLimiteItem'];

const CACHE_KEY = 'sgrai_pwa_cuadrantes_limites_v1';

function leerCacheLocal(): CuadranteLimiteItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CuadranteLimiteItem[]) : [];
  } catch {
    return [];
  }
}

function guardarCacheLocal(items: CuadranteLimiteItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(items));
  } catch {
    // Ignorar cuota de almacenamiento llena
  }
}

export async function obtenerLimitesCuadrantesPwa(
  signal?: AbortSignal
): Promise<CuadranteLimiteItem[]> {
  try {
    const baseUrl =
      typeof window !== 'undefined' && process.env.NODE_ENV !== 'test'
        ? ''
        : process.env.NEXT_PUBLIC_API_URL || '';
    const response = await fetch(`${baseUrl}/api/cuadrantes/limites`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'X-Auth-Client': 'terreno',
      },
      signal,
    });

    if (!response.ok) {
      return leerCacheLocal();
    }

    const body = (await response.json().catch(() => null)) as {
      data?: CuadranteLimiteItem[];
    } | null;

    if (body && Array.isArray(body.data)) {
      guardarCacheLocal(body.data);
      return body.data;
    }

    return leerCacheLocal();
  } catch {
    return leerCacheLocal();
  }
}
