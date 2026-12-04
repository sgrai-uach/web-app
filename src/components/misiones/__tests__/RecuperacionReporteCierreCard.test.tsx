import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { RecuperacionReporteCierreCard } from '../RecuperacionReporteCierreCard';
import * as reporteRecuperacionService from '@/services/reporteRecuperacionService';
import type { MisionLocal } from '@/types/offline';

const showErrorMock = vi.fn();

vi.mock('@/components/ui/Toast', () => ({
  useToastOptional: () => ({
    showSuccess: vi.fn(),
    showWarning: vi.fn(),
    showError: showErrorMock,
  }),
}));

const misionFixture: MisionLocal = {
  id: '10000000-0000-4000-8000-000000000001',
  incidenteId: '',
  codigoIncidente: 'MIS-REC-001',
  tipoMision: 'RECUPERACION',
  tipologia: 'Recuperación operativa',
  direccion: 'Collico',
  prioridad: 'ALTA',
  estado: 'EN_CURSO',
  fechaDespacho: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
  datosAdicionales: {
    recuperacion: {
      id: '30000000-0000-4000-8000-000000000001',
      codigo: 'REC-2026-0001',
      estado: 'EN_EJECUCION',
      sector: 'Collico',
      recursos: [
        {
          recursoId: '20000000-0000-4000-8000-000000000010',
          nombre: 'Planchas de Zinc',
          esIndividual: false,
          cantidadAsignada: 20,
        },
        {
          recursoId: '20000000-0000-4000-8000-000000000020',
          nombre: 'Camioneta 4x4',
          esIndividual: true,
          cantidadAsignada: 1,
        },
      ],
    },
  },
};

describe('RecuperacionReporteCierreCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('bloquea recursos esIndividual en 0 y permite vaciar input de consumibles', async () => {
    render(<RecuperacionReporteCierreCard misionActual={misionFixture} />);

    expect(
      screen.getByText(/Activo individual \(se reintegra íntegro\)/i)
    ).toBeInTheDocument();

    const inputActivo = screen.getByLabelText('Consumido de Camioneta 4x4') as HTMLInputElement;
    expect(inputActivo).toBeDisabled();
    expect(inputActivo.value).toBe('0');

    const inputZinc = screen.getByLabelText('Consumido de Planchas de Zinc') as HTMLInputElement;
    expect(inputZinc.value).toBe('20');

    fireEvent.change(inputZinc, { target: { value: '' } });
    expect(inputZinc.value).toBe('');

    fireEvent.change(inputZinc, { target: { value: '15' } });
    expect(inputZinc.value).toBe('15');
    expect(screen.getByText('5 un.')).toBeInTheDocument();
  });

  it('valida resumen mínimo de 10 caracteres antes de abrir el modal', () => {
    render(<RecuperacionReporteCierreCard misionActual={misionFixture} />);

    fireEvent.change(screen.getByLabelText('Resumen de cierre en terreno'), {
      target: { value: 'corto' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Reporte de Cierre/i }));

    expect(
      screen.getByText(/El resumen de cierre debe tener al menos 10 caracteres/i)
    ).toBeInTheDocument();
  });

  it('envía el reporte al confirmar y notifica onReporteEnviado', async () => {
    const misionActualizada: MisionLocal = {
      ...misionFixture,
      datosAdicionales: {
        recuperacion: {
          id: '30000000-0000-4000-8000-000000000001',
          codigo: 'REC-2026-0001',
          estado: 'EN_EJECUCION',
          sector: 'Collico',
          recursos: misionFixture.datosAdicionales!.recuperacion as never,
          reportePatrulla: {
            resumen: 'Entrega de 15 planchas completada.',
            consumos: [],
            reportadoEn: '2026-12-01T12:00:00.000Z',
            reportadoPor: null,
          },
        },
      },
    };
    const spy = vi
      .spyOn(reporteRecuperacionService, 'reportarCierreRecuperacionTerreno')
      .mockResolvedValueOnce({
        mision: misionActualizada,
        enColaOffline: false,
        mensaje: 'Reporte enviado.',
      });
    const onReporteEnviado = vi.fn();

    render(
      <RecuperacionReporteCierreCard
        misionActual={misionFixture}
        onReporteEnviado={onReporteEnviado}
      />
    );

    fireEvent.change(screen.getByLabelText('Resumen de cierre en terreno'), {
      target: { value: 'Entrega de 15 planchas completada.' },
    });
    fireEvent.change(screen.getByLabelText('Consumido de Planchas de Zinc'), {
      target: { value: '15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Reporte de Cierre/i }));

    await screen.findByText(/Confirmar envío de reporte de cierre/i);
    const botonesEnvio = screen.getAllByRole('button', {
      name: /Enviar Reporte de Cierre/i,
    });
    fireEvent.click(botonesEnvio[1]);

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(misionFixture.id, {
        resumenCierre: 'Entrega de 15 planchas completada.',
        consumos: [
          {
            recursoId: '20000000-0000-4000-8000-000000000010',
            cantidadConsumida: 15,
          },
          {
            recursoId: '20000000-0000-4000-8000-000000000020',
            cantidadConsumida: 0,
          },
        ],
        misionActual: misionFixture,
      });
      expect(onReporteEnviado).toHaveBeenCalledWith(misionActualizada);
    });
  });

  it('respeta deshabilitado=true bloqueando inputs y botón', () => {
    render(<RecuperacionReporteCierreCard misionActual={misionFixture} deshabilitado />);

    expect(screen.getByLabelText('Resumen de cierre en terreno')).toBeDisabled();
    expect(screen.getByLabelText('Consumido de Planchas de Zinc')).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Enviar Reporte de Cierre/i })
    ).toBeDisabled();
  });

  it('BUG-H75-PWA-08: escucha sgrai:sync-error para la misión actual y muestra alerta + toast de error', async () => {
    render(<RecuperacionReporteCierreCard misionActual={misionFixture} />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent('sgrai:sync-error', {
          detail: {
            tipo: 'REPORTAR_CIERRE_RECUPERACION',
            misionId: misionFixture.id,
            mensaje: 'El operativo ya fue cerrado por Centro de Mando.',
          },
        })
      );
    });

    expect(
      await screen.findByText('El operativo ya fue cerrado por Centro de Mando.')
    ).toBeInTheDocument();
    expect(showErrorMock).toHaveBeenCalledWith(
      'El operativo ya fue cerrado por Centro de Mando.',
      'Error al sincronizar reporte'
    );
  });

  it('BUG-H75-PWA-08: excluye activos esIndividual de los totales del modal y usa 0 como fallback en resumen', async () => {
    render(<RecuperacionReporteCierreCard misionActual={misionFixture} />);

    fireEvent.change(screen.getByLabelText('Resumen de cierre en terreno'), {
      target: { value: 'Entrega de 15 planchas y retorno íntegro de vehículo.' },
    });
    fireEvent.change(screen.getByLabelText('Consumido de Planchas de Zinc'), {
      target: { value: '15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Reporte de Cierre/i }));

    await screen.findByText(/Confirmar envío de reporte de cierre/i);
    expect(screen.getByText('15 de 20 un.')).toBeInTheDocument();
    expect(screen.getAllByText('5 un.').length).toBeGreaterThanOrEqual(1);

    const misionConReporte: MisionLocal = {
      ...misionFixture,
      datosAdicionales: {
        recuperacion: {
          ...(misionFixture.datosAdicionales!.recuperacion as Record<string, unknown>),
          reportePatrulla: {
            resumen: 'Entrega de 15 planchas completada.',
            consumos: [
              {
                recursoId: '20000000-0000-4000-8000-000000000010',
                cantidadConsumida: 15,
              },
            ],
            reportadoEn: '2026-12-01T12:00:00.000Z',
            reportadoPor: { id: 'u-1', nombre: 'Mario' },
          },
        },
      },
    };

    render(<RecuperacionReporteCierreCard misionActual={misionConReporte} />);
    expect(
      screen.getByText(/Consumido: 0 \/ 1 un\. \(Devolver: 1 un\. · Activo individual\)/i)
    ).toBeInTheDocument();
  });
});
