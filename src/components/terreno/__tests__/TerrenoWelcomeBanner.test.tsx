import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TerrenoWelcomeBanner } from '../TerrenoWelcomeBanner';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    usuario: {
      nombre: 'Carlos Muñoz',
      rolNombre: 'Operador de Patrulla Verificadora Territorial Sector Norte',
      unidadNombre: 'Patrulla Móvil Alfa 01',
    },
    esCuadrilla: false,
  }),
}));

vi.mock('@/components/common/MunicipalBrand', () => ({
  MunicipalBrand: () => <div data-testid="municipal-brand" />,
}));

describe('TerrenoWelcomeBanner', () => {
  it('renderiza el rol y unidad usando Chip multiline con ícono protegido', () => {
    render(<TerrenoWelcomeBanner />);

    const texto = screen.getByText(
      'Patrulla Móvil Alfa 01 · Operador de Patrulla Verificadora Territorial Sector Norte'
    );
    expect(texto).toBeInTheDocument();

    const chipRoot = texto.parentElement;
    expect(chipRoot).not.toBeNull();
    expect(chipRoot?.className).toMatch(/multiline/);
    expect(chipRoot?.className).toMatch(/sage/);
    const iconWrapper = chipRoot?.querySelector('[aria-hidden="true"]');
    expect(iconWrapper).not.toBeNull();
    expect(iconWrapper?.querySelector('svg')).not.toBeNull();
  });
});
