import { describe, it, expect } from 'vitest';
import {
  calcularDvRut,
  validarRutChileno,
  normalizarRut,
  formatearRut,
  formatearRutVisual,
  formatearRutEnVivo,
  formatearIdentificadorLoginEnVivo,
} from './rut';

describe('Validación de RUT chileno (Módulo 11)', () => {
  it('valida RUTs cortos (1 a 6 dígitos) y rechaza 1-7 y 0-0', () => {
    expect(calcularDvRut('1')).toBe('9');
    expect(validarRutChileno('1-9')).toBe(true);
    expect(validarRutChileno('19')).toBe(true);
    expect(validarRutChileno('2-7')).toBe(true);
    expect(validarRutChileno('6-K')).toBe(true);
    expect(validarRutChileno('1.234-3')).toBe(true);
    expect(validarRutChileno('1-7')).toBe(false);
    expect(validarRutChileno('0-0')).toBe(false);
  });

  it('valida RUTs chilenos reales válidos', () => {
    expect(validarRutChileno('11.111.111-1')).toBe(true);
    expect(validarRutChileno('11111111-1')).toBe(true);
    expect(validarRutChileno('111111111')).toBe(true);
    expect(validarRutChileno('10.000.013-K')).toBe(true);
    expect(validarRutChileno('10000013-k')).toBe(true);
    expect(validarRutChileno('12.345.678-5')).toBe(true);
  });

  it('rechaza RUTs con dígito verificador erróneo, prefijos basura o formato inválido', () => {
    expect(validarRutChileno('11.111.111-2')).toBe(false);
    expect(validarRutChileno('12345678-0')).toBe(false);
    expect(validarRutChileno('12.345.678-9')).toBe(false);
    expect(validarRutChileno('RUT: 12.345.678-5')).toBe(false);
    expect(validarRutChileno('abc')).toBe(false);
    expect(validarRutChileno('')).toBe(false);
  });

  it('normaliza al formato canónico sin puntos y formatea visualmente', () => {
    expect(normalizarRut('1-9')).toBe('1-9');
    expect(normalizarRut('12.345.678-5')).toBe('12345678-5');
    expect(normalizarRut('10.000.013-k')).toBe('10000013-K');
    expect(formatearRut('111111111')).toBe('11111111-1');
    expect(formatearRut('11.111.111-1')).toBe('11111111-1');
    expect(formatearRut('111111111', true)).toBe('11.111.111-1');
    expect(formatearRutVisual('12345678-5')).toBe('12.345.678-5');
    expect(formatearRutVisual('12.***.***-5')).toBe('12.***.***-5');
  });

  it('formatea RUT en vivo y distingue correos en identificador de login', () => {
    expect(formatearRutEnVivo('123456785')).toBe('12.345.678-5');
    expect(formatearRutEnVivo('12345678k')).toBe('12.345.678-K');
    expect(formatearIdentificadorLoginEnVivo('123456785')).toBe('12.345.678-5');
    expect(formatearIdentificadorLoginEnVivo('juan@valdivia.cl')).toBe('juan@valdivia.cl');
    expect(formatearIdentificadorLoginEnVivo('karen@valdivia.cl')).toBe('karen@valdivia.cl');
  });
});
