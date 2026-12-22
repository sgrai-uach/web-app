/**
 * Utilidades de validación, normalización y formateo de RUT chileno (Módulo 11).
 * Paridad 1:1 con sgrai-api/src/lib/shared/chilean-formats.ts y sgrai-web.
 */

const RUT_SYNTAX_REGEX = /^(?:\d{1,8}|\d{1,3}(?:\.\d{3})+)-?[\dkK]$/;

/**
 * Calcula el dígito verificador chileno (Módulo 11) para un cuerpo numérico entero >= 1.
 */
export function calcularDvRut(cuerpoNumerico: string): string {
  let suma = 0;
  let multiplicador = 2;

  for (let i = cuerpoNumerico.length - 1; i >= 0; i--) {
    suma += Number(cuerpoNumerico[i]) * multiplicador;
    multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
  }

  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

/**
 * Valida si un RUT chileno es válido según el algoritmo Módulo 11.
 * Acepta cuerpos de 1 a 8 dígitos (>= 1, ej. desde 1-9 hasta 99.999.999-X),
 * con o sin puntos y con o sin guion. Rechaza 0-0 y prefijos basura.
 */
export function validarRutChileno(rut: string): boolean {
  if (!rut || typeof rut !== 'string') {
    return false;
  }

  const trimmed = rut.trim();
  if (!RUT_SYNTAX_REGEX.test(trimmed)) {
    return false;
  }

  const limpio = trimmed.replace(/[.-]/g, '').toUpperCase();
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);

  if (cuerpo.length < 1 || cuerpo.length > 8 || !/^\d+$/.test(cuerpo)) {
    return false;
  }

  const cuerpoSinCeros = cuerpo.replace(/^0+/, '');
  if (cuerpoSinCeros.length === 0) {
    return false;
  }

  return dv === calcularDvRut(cuerpoSinCeros);
}

/**
 * Normaliza un RUT chileno al formato canónico BD/API: 'XXXXXXXX-Y'
 * (sin puntos, sin ceros a la izquierda, con guion y DV en mayúscula).
 */
export function normalizarRut(rut: string): string {
  if (!rut || typeof rut !== 'string') return '';
  const limpio = rut.trim().replace(/[.-]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;
  const cuerpo = limpio.slice(0, -1).replace(/^0+/, '') || '0';
  const dv = limpio.slice(-1);
  return `${cuerpo}-${dv}`;
}

/**
 * Formatea un RUT chileno mientras se escribe o para envío ("12.345.678-K" o "12345678-K").
 */
export function formatearRut(rut: string, conPuntos = false): string {
  if (!rut || typeof rut !== 'string') return '';
  const limpio = rut.replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;

  const cuerpoRaw = limpio.slice(0, -1);
  const cuerpoSinCeros = cuerpoRaw.replace(/^0+/, '');
  const cuerpo = cuerpoSinCeros.length > 0 ? cuerpoSinCeros : cuerpoRaw;
  const dv = limpio.slice(-1);

  if (!conPuntos) {
    return `${cuerpo}-${dv}`;
  }

  let formateado = '';
  let contador = 0;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    formateado = cuerpo[i] + formateado;
    contador++;
    if (contador === 3 && i !== 0) {
      formateado = '.' + formateado;
      contador = 0;
    }
  }

  return `${formateado}-${dv}`;
}

/**
 * Formatea un RUT chileno con puntos de miles para visualización humana ('12.345.678-5', '1-9').
 * Preserva valores enmascarados PII que contengan '*'.
 */
export function formatearRutVisual(rut: string | null | undefined): string {
  if (!rut) return '';
  const trimmed = rut.trim();
  if (!trimmed || trimmed.includes('*')) return trimmed;
  return formatearRut(trimmed, true);
}

/**
 * Formatea un RUT en tiempo real mientras el usuario escribe en un input.
 */
export function formatearRutEnVivo(valor: string): string {
  const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase();
  if (!limpio) return '';
  return formatearRut(limpio, true);
}

/**
 * Formatea un identificador de acceso (Correo o RUT) en vivo:
 * solo aplica formato RUT si comienza con dígito y no contiene caracteres de correo.
 */
export function formatearIdentificadorLoginEnVivo(valor: string): string {
  if (!valor) return '';
  if (!/^[0-9]/.test(valor) || /[^0-9kK.\-\s]/.test(valor)) {
    return valor;
  }
  return formatearRutEnVivo(valor);
}
