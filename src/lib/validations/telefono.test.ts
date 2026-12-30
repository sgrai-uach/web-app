import { describe, it, expect } from 'vitest';
import {
  limpiarTelefono,
  validarTelefonoChileno,
  normalizarTelefonoParaEnvio,
  formatearTelefonoVisual,
} from './telefono';

describe('Validación de teléfono chileno (PWA)', () => {
  it('limpia caracteres de formato', () => {
    expect(limpiarTelefono('+56 (63) 228-8600')).toBe('+56632288600');
  });

  it('valida móviles, fijos RM, fijos regionales Valdivia y VoIP', () => {
    expect(validarTelefonoChileno('912345678')).toBe(true);
    expect(validarTelefonoChileno('+56912345678')).toBe(true);
    expect(validarTelefonoChileno('632288600')).toBe(true);
    expect(validarTelefonoChileno('+56 63 228 8600')).toBe(true);
    expect(validarTelefonoChileno('221234567')).toBe(true);
  });

  it('rechaza teléfonos inválidos', () => {
    expect(validarTelefonoChileno('')).toBe(false);
    expect(validarTelefonoChileno('1234567')).toBe(false);
    expect(validarTelefonoChileno('012345678')).toBe(false);
    expect(validarTelefonoChileno('+5491122334455')).toBe(false);
  });

  it('normaliza a E.164 +56XXXXXXXXX y formatea visualmente', () => {
    expect(normalizarTelefonoParaEnvio('912345678')).toBe('+56912345678');
    expect(normalizarTelefonoParaEnvio('632288600')).toBe('+56632288600');
    expect(formatearTelefonoVisual('+56912345678')).toBe('+56 9 1234 5678');
    expect(formatearTelefonoVisual('+56632288600')).toBe('+56 63 228 8600');
    expect(formatearTelefonoVisual('+56 9 **** 3344')).toBe('+56 9 **** 3344');
  });
});
