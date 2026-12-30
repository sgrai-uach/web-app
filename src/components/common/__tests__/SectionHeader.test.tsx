import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SectionHeader } from '../SectionHeader';

describe('SectionHeader', () => {
  it('renderiza el título y contador cuando se entrega count', () => {
    render(<SectionHeader title="Misiones Pendientes" count={3} />);
    expect(
      screen.getByRole('heading', { name: 'Misiones Pendientes' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('3 elementos')).toHaveTextContent('3');
  });
});
