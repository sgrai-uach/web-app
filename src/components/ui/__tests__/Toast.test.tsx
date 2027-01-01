import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { ToastProvider, useToast, useToastOptional } from '../Toast';

function TestConsumer() {
  const { showSuccess, showWarning } = useToast();
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          showSuccess('Misión aceptada exitosamente.', 'Asignación aceptada', {
            dedupKey: 'aceptar-mis-1',
          })
        }
      >
        Emitir Éxito
      </button>
      <button
        type="button"
        onClick={() =>
          showWarning('Guardado en cola offline.', 'Guardado sin conexión', {
            durationMs: 4000,
          })
        }
      >
        Emitir Aviso
      </button>
      <button
        type="button"
        onClick={() =>
          showSuccess('Sin cierre automático', 'Alerta fija', { durationMs: 0 })
        }
      >
        Emitir Fija
      </button>
    </div>
  );
}

function OptionalConsumer() {
  const toast = useToastOptional();
  return <span data-testid="toast-optional">{toast ? 'presente' : 'nulo'}</span>;
}

describe('ToastProvider deduplication y barra de progreso (sgrai-pwa)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('evita apilar toasts duplicados por dedupKey o huella en ventana de 3 segundos', () => {
    vi.useFakeTimers();

    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>
    );

    const btnExito = screen.getByRole('button', { name: 'Emitir Éxito' });
    const btnAviso = screen.getByRole('button', { name: 'Emitir Aviso' });

    act(() => {
      btnExito.click();
      btnExito.click();
      btnExito.click();
      btnAviso.click();
      btnAviso.click();
    });

    expect(screen.getAllByText('Misión aceptada exitosamente.')).toHaveLength(1);
    expect(screen.getAllByText('Guardado en cola offline.')).toHaveLength(1);
  });

  it('useToastOptional retorna null fuera de ToastProvider sin lanzar error', () => {
    render(<OptionalConsumer />);
    expect(screen.getByTestId('toast-optional')).toHaveTextContent('nulo');
  });

  it('renderiza barra de progreso, pausa con hover/foco y desaparece al vencer durationMs', () => {
    vi.useFakeTimers();

    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>
    );

    act(() => {
      screen.getByRole('button', { name: 'Emitir Aviso' }).click();
    });

    const alert = screen.getByRole('alert');
    const bar = screen.getByTestId('toast-progress-bar');
    expect(bar).toHaveStyle({ animationDuration: '4000ms' });
    expect(bar).toHaveAttribute('data-paused', 'false');

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.mouseEnter(alert);
    expect(screen.getByTestId('toast-progress-bar')).toHaveAttribute('data-paused', 'true');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.mouseLeave(alert);
    expect(screen.getByTestId('toast-progress-bar')).toHaveAttribute('data-paused', 'false');

    act(() => {
      vi.advanceTimersByTime(2600);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('omite barra de progreso cuando durationMs es 0', () => {
    vi.useFakeTimers();

    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>
    );

    act(() => {
      screen.getByRole('button', { name: 'Emitir Fija' }).click();
    });

    expect(screen.queryByTestId('toast-progress-bar')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getByText('Alerta fija')).toBeInTheDocument();
  });
});
