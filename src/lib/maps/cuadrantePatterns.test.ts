import { describe, it, expect } from 'vitest';
import { generarTooltipCuadrantePwaHtml } from './cuadrantePatterns';

describe('generarTooltipCuadrantePwaHtml', () => {
  const cuadrante = {
    codigo: 'CUAD-SUR',
    nombre: 'Cuadrante Sur',
    color: '#0072B2',
    textura: 'DIAGONAL_DER' as const,
  };

  it('muestra el nombre del cuadrante y oculta el enum codigo sin daltonismo', () => {
    const html = generarTooltipCuadrantePwaHtml(cuadrante, false, 0);
    expect(html).toContain('Cuadrante Sur');
    expect(html).not.toContain('CUAD-SUR');
    expect(html).not.toContain('Diagonal');
  });

  it('incluye la etiqueta de textura cuando modoDaltonismo es true, sin exponer codigo', () => {
    const html = generarTooltipCuadrantePwaHtml(cuadrante, true, 0);
    expect(html).toContain('Cuadrante Sur');
    expect(html).not.toContain('CUAD-SUR');
    expect(html).toContain('Diagonal');
  });
});
