import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EmptyState } from '../EmptyState';

describe('EmptyState', () => {
  it('renderiza título, descripción y botón de acción táctil', () => {
    const onAction = vi.fn();
    render(
      <EmptyState
        title="Sin misiones"
        description="No existen misiones asignadas."
        actionLabel="Actualizar"
        onAction={onAction}
      />
    );

    expect(screen.getByText('Sin misiones')).toBeInTheDocument();
    expect(screen.getByText('No existen misiones asignadas.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
