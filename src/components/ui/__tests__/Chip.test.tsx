import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Car } from 'lucide-react';
import { Chip } from '../Chip';

describe('Chip estándar SGRAI-PWA', () => {
  it('renderiza variantes sage e inverse y soporta dot con pulso', () => {
    const { rerender } = render(
      <Chip variant="sage" size="md" dot dotPulse>
        Operador
      </Chip>
    );
    expect(screen.getByText('Operador')).toBeInTheDocument();

    rerender(
      <Chip variant="inverse" size="sm">
        MIS-001
      </Chip>
    );
    expect(screen.getByText('MIS-001')).toBeInTheDocument();
  });

  it('renderiza modo multiline protegiendo el contenedor de ícono', () => {
    render(
      <Chip
        variant="sage"
        size="md"
        multiline
        icon={<Car size={15} data-testid="chip-icon" />}
      >
        Patrulla Móvil Alfa 01 · Encargado de Verificación Territorial
      </Chip>
    );

    const icon = screen.getByTestId('chip-icon');
    expect(icon).toBeInTheDocument();
    expect(icon.parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('renderiza botón con touchTarget cuando onClick está presente', () => {
    const onClick = vi.fn();
    render(
      <Chip variant="warning" size="md" touchTarget onClick={onClick}>
        Sin señal GPS
      </Chip>
    );

    const btn = screen.getByRole('button', { name: 'Sin señal GPS' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
