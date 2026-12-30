/**
 * Utilidades de validación, normalización y formateo de número telefónico chileno.
 * Paridad 1:1 con sgrai-api/src/lib/shared/chilean-formats.ts y sgrai-web.
 */

/**
 * Limpia caracteres de formato en un teléfono (espacios, guiones, paréntesis).
 */
export function limpiarTelefono(telefono: string): string {
  if (!telefono || typeof telefono !== 'string') return '';
  return telefono.replace(/[\s\-()]/g, '').trim();
}

/**
 * Valida si un número telefónico corresponde a un teléfono chileno válido (SUBTEL 9 dígitos nacionales).
 */
export function validarTelefonoChileno(telefono: string): boolean {
  const limpio = limpiarTelefono(telefono);
  if (!limpio) return false;
  return /^(?:\+?56)?[2-9]\d{8}$/.test(limpio);
}

/**
 * Formatea el número normalizado para el envío a la API (formato E.164 '+56XXXXXXXXX').
 */
export function normalizarTelefonoParaEnvio(telefono: string): string {
  const limpio = limpiarTelefono(telefono);
  const match = limpio.match(/^(?:\+?56)?([2-9]\d{8})$/);
  if (match) {
    return `+56${match[1]}`;
  }
  return telefono.trim();
}

/**
 * Formatea un teléfono chileno para visualización humana:
 * - Móvil (9) y fijo RM (2): '+56 9 1234 5678' / '+56 2 2123 4567'
 * - Fijos regionales (ej. Valdivia 63): '+56 63 228 8600'
 * Preserva valores enmascarados PII que contengan '*'.
 */
export function formatearTelefonoVisual(telefono: string | null | undefined): string {
  if (!telefono) return '';
  const trimmed = telefono.trim();
  if (!trimmed || trimmed.includes('*')) return trimmed;
  if (!validarTelefonoChileno(trimmed)) return trimmed;

  const e164 = normalizarTelefonoParaEnvio(trimmed);
  const nacional = e164.slice(3);

  if (nacional.startsWith('9') || nacional.startsWith('2')) {
    return `+56 ${nacional[0]} ${nacional.slice(1, 5)} ${nacional.slice(5)}`;
  }

  return `+56 ${nacional.slice(0, 2)} ${nacional.slice(2, 5)} ${nacional.slice(5)}`;
}
