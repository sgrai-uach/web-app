import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MunicipalBrand } from '../MunicipalBrand';

describe('MunicipalBrand (PWA /terreno)', () => {
  it('renderiza el logotipo oficial con basePath /terreno', () => {
    render(<MunicipalBrand variant="vertical-white" />);
    const img = screen.getByAltText('Ilustre Municipalidad de Valdivia');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', '/terreno/branding/logo-valdivia-blanco.png');
  });

  it('renderiza la bajada DGRD cuando showDirection es true', () => {
    render(<MunicipalBrand variant="vertical-white" showDirection />);
    expect(
      screen.getByText('Dirección de Gestión de Riesgos de Desastres')
    ).toBeInTheDocument();
  });
});
