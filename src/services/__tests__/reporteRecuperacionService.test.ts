import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '@/lib/api/client';
import * as offlineQueue from '@/services/offlineQueue';
import * as misionesService from '@/services/misionesService';
import { reportarCierreRecuperacionTerreno } from '../reporteRecuperacionService';
import type { MisionLocal } from '@/types/offline';
import type { components } from '@/types/api-generated';

vi.mock('@/lib/api/client', () => ({
  default: {
    POST: vi.fn(),
  },
}));

vi.mock('@/services/offlineQueue', () => ({
  encolarAccionOutbox: vi.fn().mockResolvedValue(undefined),
  guardarMisionLocal: vi.fn().mockResolvedValue(undefined),
  obtenerMisionLocalPorId: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/services/misionesService', async (importOriginal) => {
  const actual = await importOriginal<typeof misionesService>();
  return {
    ...actual,
    obtenerCoordenadasOpcionales: vi.fn().mockResolvedValue({}),
  };
});

const misionBase: MisionLocal = {
  id: '10000000-0000-4000-8000-000000000001',
  incidenteId: '',
  codigoIncidente: 'MIS-REC-001',
  tipoMision: 'RECUPERACION',
  tipologia: 'Recuperación operativa',
  direccion: 'Collico, Valdivia',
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

describe('reporteRecuperacionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('envía reporte online con POST y guarda la misión localmente sin marca pendiente', async () => {
    const respuestaContrato: components['schemas']['ReportarCierreRecuperacionResponse'] = {
      message: 'Reporte de cierre enviado al Centro de Mando.',
      data: {
        misionId: misionBase.id,
        recuperacionId: '30000000-0000-4000-8000-000000000001',
        reportePatrulla: {
          resumen: 'Entrega de 12 planchas completada.',
          consumos: [
            {
              recursoId: '20000000-0000-4000-8000-000000000010',
              cantidadConsumida: 12,
            },
            {
              recursoId: '20000000-0000-4000-8000-000000000020',
              cantidadConsumida: 0,
            },
          ],
          reportadoEn: '2026-12-01T12:00:00.000Z',
          reportadoPor: { id: 'u-1', nombre: 'Mario Patrullero' },
        },
        hito: {
          id: '50000000-0000-4000-8000-000000000001',
          misionId: misionBase.id,
          hito: 'REPORTE_CIERRE_RECUPERACION',
          descripcion: 'Patrulla reportó término de operativo en terreno.',
          registradoPorId: 'u-1',
          latitud: null,
          longitud: null,
          creadoEn: '2026-12-01T12:00:00.000Z',
        },
      },
    };

    vi.mocked(apiClient.POST).mockImplementationOnce(
      (async () => ({
        data: respuestaContrato,
        error: undefined,
        response: { ok: true, status: 200 } as Response,
      })) as typeof apiClient.POST
    );

    const res = await reportarCierreRecuperacionTerreno(misionBase.id, {
      resumenCierre: 'Entrega de 12 planchas completada.',
      consumos: [
        {
          recursoId: '20000000-0000-4000-8000-000000000010',
          cantidadConsumida: 12,
        },
        {
          recursoId: '20000000-0000-4000-8000-000000000020',
          cantidadConsumida: 0,
        },
      ],
      misionActual: misionBase,
    });

    expect(res.enColaOffline).toBe(false);
    expect(res.mensaje).toBe('Reporte de cierre enviado al Centro de Mando.');
    expect(res.mision.sincronizacionPendiente).toBe(false);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledTimes(1);
    expect(offlineQueue.encolarAccionOutbox).not.toHaveBeenCalled();
  });

  it('encola en outbox offline cuando navigator.onLine es false', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });

    const res = await reportarCierreRecuperacionTerreno(misionBase.id, {
      resumenCierre: 'Trabajo completado sin señal celular.',
      consumos: [
        {
          recursoId: '20000000-0000-4000-8000-000000000010',
          cantidadConsumida: 5,
        },
      ],
      misionActual: misionBase,
    });

    expect(res.enColaOffline).toBe(true);
    expect(res.mision.sincronizacionPendiente).toBe(true);
    expect(offlineQueue.encolarAccionOutbox).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'REPORTAR_CIERRE_RECUPERACION',
        url: `/api/misiones/${misionBase.id}/reportar-cierre-recuperacion`,
      })
    );
  });

  it('rechaza localmente consumo > 0 sobre recurso esIndividual o consumo excedido', async () => {
    await expect(
      reportarCierreRecuperacionTerreno(misionBase.id, {
        resumenCierre: 'Resumen válido de al menos diez caracteres.',
        consumos: [
          {
            recursoId: '20000000-0000-4000-8000-000000000020',
            cantidadConsumida: 1,
          },
        ],
        misionActual: misionBase,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      reportarCierreRecuperacionTerreno(misionBase.id, {
        resumenCierre: 'Resumen válido de al menos diez caracteres.',
        consumos: [
          {
            recursoId: '20000000-0000-4000-8000-000000000010',
            cantidadConsumida: 99,
          },
        ],
        misionActual: misionBase,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(apiClient.POST).not.toHaveBeenCalled();
  });

  it('propaga MisionServiceError 409 cuando el servidor rechaza el reporte', async () => {
    vi.mocked(apiClient.POST).mockImplementationOnce(
      (async () => ({
        data: undefined,
        error: { message: 'El operativo ya fue cerrado.' },
        response: { ok: false, status: 409 } as Response,
      })) as typeof apiClient.POST
    );

    await expect(
      reportarCierreRecuperacionTerreno(misionBase.id, {
        resumenCierre: 'Resumen válido de al menos diez caracteres.',
        consumos: [],
        misionActual: misionBase,
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      message: 'El operativo ya fue cerrado.',
    });
  });
});
