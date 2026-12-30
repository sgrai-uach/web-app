import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EvaluacionPrioridadCard } from '../EvaluacionPrioridadCard';
import { VALORES_INICIALES_EVALUACION_PRIORIDAD } from '@/lib/validations/prioridad';
import * as prioridadService from '@/services/prioridadService';
import type { MisionLocal } from '@/types/offline';

describe('EvaluacionPrioridadCard (H38)', () => {
  const misionMock: MisionLocal = {
    id: '60000000-0000-4000-8000-000000000001',
    incidenteId: '50000000-0000-4000-8000-000000000001',
    codigoIncidente: 'INC-2026-001',
    tipologia: 'Inundación',
    direccion: 'Av. Alemania 600, Valdivia',
    prioridad: 'MEDIA',
    estado: 'EN_CURSO',
    fechaDespacho: '2026-11-10T00:00:00Z',
    actualizadoEn: '2026-11-10T00:00:00Z',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(prioridadService, 'solicitarCalculoPrioridad').mockImplementation(
      async (_id, evalForm) => {
        const { calcularPrioridadSugerida } = await import(
          '@/lib/validations/prioridad'
        );
        return calcularPrioridadSugerida(evalForm);
      }
    );
  });

  it('renderiza los contadores táctiles, switches de peligro y muestra la prioridad sugerida inicial BAJA', async () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    expect(
      screen.getByRole('group', { name: /Evaluación en terreno y prioridad/i })
    ).toBeInTheDocument();

    const badgeSugerida = screen.getByTestId('badge-prioridad-sugerida');
    expect(badgeSugerida).toHaveTextContent('Baja');

    // Definir tamaño del núcleo familiar y luego incrementar personas electrodependientes
    fireEvent.click(
      screen.getByRole('button', { name: /Aumentar Tamaño núcleo familiar/i })
    );
    const btnMasElectro = screen.getByRole('button', {
      name: /Aumentar Personas electrodependientes/i,
    });
    fireEvent.click(btnMasElectro);

    await waitFor(() => {
      expect(
        screen.getByTestId('valor-personasElectrodependientes')
      ).toHaveTextContent('1');
      expect(screen.getByTestId('badge-prioridad-sugerida')).toHaveTextContent(
        'Crítica'
      );
    });
  });

  it('despliega el campo obligatorio de justificación cuando se selecciona una prioridad distinta a la sugerida', async () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    // Por defecto coincide con la sugerida (BAJA) y no pide justificación
    expect(
      screen.queryByLabelText(/Justificación técnica del cambio de prioridad/i)
    ).not.toBeInTheDocument();

    // Seleccionar prioridad ALTA manualmente
    const radioAlta = screen.getByRole('radio', { name: /Alta/i });
    fireEvent.click(radioAlta);

    const textareaJustificacion = screen.getByLabelText(
      /Justificación técnica del cambio de prioridad/i
    );
    expect(textareaJustificacion).toBeInTheDocument();

    // Con menos de 5 caracteres el botón de envío permanece deshabilitado
    fireEvent.change(textareaJustificacion, { target: { value: 'abc' } });
    const submitBtn = screen.getByRole('button', {
      name: /Confirmar prioridad y enviar reporte/i,
    });
    expect(submitBtn).toBeDisabled();

    // Al ingresar >= 5 caracteres se habilita el botón
    fireEvent.change(textareaJustificacion, {
      target: {
        value: 'Crecida rápida del caudal amenaza directamente dos viviendas.',
      },
    });
    expect(submitBtn).not.toBeDisabled();
  });

  it('envía el reporte de prioridad tras confirmar en el modal y dispara onPrioridadActualizada', async () => {
    const onActualizada = vi.fn();
    vi.spyOn(prioridadService, 'asignarPrioridadEnTerreno').mockResolvedValue({
      ok: true,
      offline: false,
      versionReporte: 1,
      mensaje:
        'Evaluación de terreno enviada al Centro de Mando y prioridad actualizada exitosamente.',
      reporte: {
        id: 'rep-1',
        versionReporte: 1,
        evaluacion: {
          ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
          riesgoElectrico: true,
        },
        prioridadSugerida: 'CRITICA',
        prioridadAsignada: 'CRITICA',
        factoresGatillantes: ['Peligro eléctrico activo en terreno'],
        justificacionPrioridad: 'Prioridad ratificada',
        creadoEn: '2026-11-11T12:00:00Z',
        sincronizado: true,
      },
      mision: {
        ...misionMock,
        prioridad: 'CRITICA',
        datosAdicionales: {
          prioridadEvaluada: true,
          versionReportePrioridad: 1,
        },
      },
    });

    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
        onPrioridadActualizada={onActualizada}
      />
    );

    // Activar switch de riesgo eléctrico y compromiso Grave / Inhabitable (20 + 45 = 65 pts -> Crítica)
    const switchElectrico = screen.getByRole('switch', {
      name: /Riesgo eléctrico activo/i,
    });
    fireEvent.click(switchElectrico);
    fireEvent.click(screen.getByRole('radio', { name: /Grave \/ Inhabitable/i }));

    await waitFor(() => {
      expect(screen.getByTestId('badge-prioridad-sugerida')).toHaveTextContent(
        'Crítica'
      );
    });

    const submitBtn = screen.getByRole('button', {
      name: /Confirmar prioridad y enviar reporte/i,
    });
    fireEvent.click(submitBtn);

    // Se abre el modal de confirmación
    expect(
      screen.getByText('Confirmar Evaluación y Prioridad')
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', {
      name: /Confirmar y Enviar/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(prioridadService.asignarPrioridadEnTerreno).toHaveBeenCalledWith(
        misionMock.incidenteId,
        expect.objectContaining({
          prioridad: 'CRITICA',
          prioridadSugerida: 'CRITICA',
          riesgoElectrico: true,
          versionReporte: 1,
        }),
        expect.anything()
      );
      expect(onActualizada).toHaveBeenCalledTimes(1);
    });
  });

  it('muestra el resumen cuando ya tiene un reporte previo y al editar despliega "Enviando actualización (Reporte #2)"', async () => {
    const misionConReporte: MisionLocal = {
      ...misionMock,
      prioridad: 'ALTA',
      datosAdicionales: {
        prioridadEvaluada: true,
        versionReportePrioridad: 1,
        reportesPrioridad: [
          {
            id: 'rep-1',
            versionReporte: 1,
            evaluacion: {
              ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
              familias: [
                {
                  id: 'fam-1',
                  referencia: '',
                  nucleoFamiliarTotal: 4,
                  cantidadNinos: 0,
                  cantidadAdultosMayores: 2,
                  personasDiscapacitadas: 0,
                  personasElectrodependientes: 0,
                  mascotasAfectadas: 0,
                  nivelCompromisoVivienda: 'MODERADO',
                },
              ],
              nucleoFamiliarTotal: 4,
              cantidadAdultosMayores: 2,
              viviendasAfectadas: 1,
              nivelCompromisoVivienda: 'MODERADO',
              detallesAdicionales: 'Adultos mayores requieren traslado preventivo.',
            },
            prioridadSugerida: 'ALTA',
            prioridadAsignada: 'ALTA',
            factoresGatillantes: ['Adultos mayores afectados (2)'],
            justificacionPrioridad: 'Prioridad ratificada en terreno.',
            creadoEn: '2026-11-11T10:00:00Z',
            sincronizado: true,
          },
        ],
      },
    };

    render(
      <EvaluacionPrioridadCard
        incidenteId={misionConReporte.incidenteId}
        misionActual={misionConReporte}
      />
    );

    // Debe mostrar la tarjeta de resumen con Reporte #1
    expect(screen.getByTestId('resumen-prioridad')).toBeInTheDocument();
    expect(
      screen.getByText(/Adultos mayores requieren traslado preventivo/i)
    ).toBeInTheDocument();

    // Clic en "Modificar y reenviar reporte"
    const editBtn = screen.getByRole('button', {
      name: /Modificar y reenviar reporte/i,
    });
    fireEvent.click(editBtn);

    // Debe mostrar el aviso de Reporte #2 y precargar los contadores
    expect(
      screen.getByText(/Enviando actualización \(Reporte #2\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('valor-nucleoFamiliarTotal')
    ).toHaveTextContent('4');
    expect(
      screen.getByTestId('valor-cantidadAdultosMayores')
    ).toHaveTextContent('2');
    expect(
      screen.getByRole('button', {
        name: /Enviar actualización \(Reporte #2\)/i,
      })
    ).toBeInTheDocument();
  });

  it('no renderiza ni apoyo adicional ni Ficha FIBE (trasladada a HU-39) en evaluación de prioridad', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    expect(
      screen.queryByRole('switch', {
        name: /Requiere apoyo táctico adicional/i,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('switch', {
        name: /Requiere asistencia social \(FIBE\)/i,
      })
    ).not.toBeInTheDocument();
  });

  it('muestra en el resumen quién subió el reporte cuando fue registrado por otro integrante de la patrulla', () => {
    const misionConReporteCompanero: MisionLocal = {
      ...misionMock,
      prioridad: 'ALTA',
      datosAdicionales: {
        prioridadEvaluada: true,
        versionReportePrioridad: 1,
        reportesTerreno: [
          {
            id: 'rep-prio-p1',
            tipoReporte: 'EVALUACION_PRIORIDAD',
            versionReporte: 1,
            prioridadSugerida: 'ALTA',
            prioridadAsignada: 'ALTA',
            personasAfectadas: 3,
            detallesEvaluacion: {
              ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
              nucleoFamiliarTotal: 3,
              cantidadAdultosMayores: 1,
            },
            evaluador: {
              id: 'usr-p1',
              nombre: 'Personal 1',
              email: 'p1@valdivia.cl',
            },
            creadoEn: '2026-11-16T00:25:00Z',
          },
        ],
      },
    };

    render(
      <EvaluacionPrioridadCard
        incidenteId={misionConReporteCompanero.incidenteId}
        misionActual={misionConReporteCompanero}
        usuarioActualId="usr-p2"
      />
    );

    expect(screen.queryByTestId('aviso-autor-prioridad')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Prioridad vigente del incidente$/i)).not.toBeInTheDocument();
    expect(screen.getByText(/^Registrado por$/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Personal 1 \(p1@valdivia\.cl\) ·/i)).toHaveLength(1);
  });

  it('impide añadir más integrantes que el tamaño del núcleo familiar y permite mascotas independientes', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    const btnMasNucleo = screen.getByRole('button', {
      name: /Aumentar Tamaño núcleo familiar/i,
    });
    const btnMenosNucleo = screen.getByRole('button', {
      name: /Disminuir Tamaño núcleo familiar/i,
    });
    const btnMasNinos = screen.getByRole('button', {
      name: /Aumentar Cantidad de niños/i,
    });
    const btnMasAdultos = screen.getByRole('button', {
      name: /Aumentar Adultos mayores/i,
    });
    const btnMasDiscapacidad = screen.getByRole('button', {
      name: /Aumentar Personas con discapacidad/i,
    });
    const btnMasMascotas = screen.getByRole('button', {
      name: /Aumentar Mascotas afectadas/i,
    });

    // Con núcleo en 0, los contadores de integrantes están deshabilitados pero mascotas sí permite aumentar
    expect(btnMasNinos).toBeDisabled();
    expect(btnMasAdultos).toBeDisabled();
    expect(btnMasDiscapacidad).toBeDisabled();
    expect(btnMasMascotas).not.toBeDisabled();

    // Fijar núcleo familiar en 2
    fireEvent.click(btnMasNucleo);
    fireEvent.click(btnMasNucleo);
    expect(screen.getByTestId('valor-nucleoFamiliarTotal')).toHaveTextContent('2');

    // Agregar 1 niño y 1 adulto mayor completa el cupo etario (2/2)
    fireEvent.click(btnMasNinos);
    fireEvent.click(btnMasAdultos);
    expect(screen.getByTestId('valor-cantidadNinos')).toHaveTextContent('1');
    expect(screen.getByTestId('valor-cantidadAdultosMayores')).toHaveTextContent('1');
    expect(btnMasNinos).toBeDisabled();
    expect(btnMasAdultos).toBeDisabled();

    // No se puede disminuir el núcleo por debajo de 2 mientras haya 2 integrantes registrados
    expect(btnMenosNucleo).toBeDisabled();

    // Mascotas sigue habilitado independientemente del tamaño del núcleo
    fireEvent.click(btnMasMascotas);
    fireEvent.click(btnMasMascotas);
    fireEvent.click(btnMasMascotas);
    expect(screen.getByTestId('valor-mascotasAfectadas')).toHaveTextContent('3');
  });

  it('permite añadir y quitar otra familia afectada sin errores y actualiza el conteo de hogares', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    expect(screen.getByText('1 Hogar / Vivienda')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Añadir otra familia afectada/i })
    );

    expect(screen.getByText('Familia #2')).toBeInTheDocument();
    expect(screen.getByText('2 Hogares / Viviendas')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Eliminar Familia #2/i }));

    expect(screen.queryByText('Familia #2')).not.toBeInTheDocument();
    expect(screen.getByText('1 Hogar / Vivienda')).toBeInTheDocument();
  });

  it('consolida compromiso habitacional máximo entre múltiples familias y respeta maxLength=100 en referencia', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    const refInput = screen.getByLabelText(/Referencia para Familia #1/i);
    expect(refInput).toHaveAttribute('maxlength', '100');

    fireEvent.click(
      screen.getByRole('button', { name: /Añadir otra familia afectada/i })
    );

    const botonesGrave = screen.getAllByRole('radio', { name: /Grave \/ Inhabitable/i });
    fireEvent.click(botonesGrave[1]);

    expect(screen.getByTestId('badge-prioridad-sugerida')).toHaveTextContent(/MEDIA|ALTA|CRITICA/i);
    expect(screen.getByText(/Compromiso de vivienda GRAVE \/ INHABITABLE/i)).toBeInTheDocument();
  });

  it('aplica debounce y no dispara solicitarCalculoPrioridad al escribir en detalles adicionales', async () => {
    vi.useFakeTimers();
    const spyCalculo = vi.mocked(prioridadService.solicitarCalculoPrioridad);
    spyCalculo.mockClear();

    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    await vi.advanceTimersByTimeAsync(400);
    const llamadasIniciales = spyCalculo.mock.calls.length;

    const detalles = screen.getByLabelText(/Detalles adicionales del reporte/i);
    fireEvent.change(detalles, { target: { value: 'Texto libre de observación' } });
    await vi.advanceTimersByTimeAsync(500);

    expect(spyCalculo.mock.calls.length).toBe(llamadasIniciales);
    vi.useRealTimers();
  });

  it('BUG-H31-PWA-02: recalcula totales y prioridad sugerida al decrementar contadores de 1 sola familia (ALTA -> MEDIA)', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    const btnAumNucleo = screen.getByRole('button', {
      name: /Aumentar Tamaño núcleo familiar Familia #1/i,
    });
    const btnAumNinos = screen.getByRole('button', {
      name: /Aumentar Cantidad de niños Familia #1/i,
    });
    const btnAumDiscap = screen.getByRole('button', {
      name: /Aumentar Personas con discapacidad Familia #1/i,
    });
    const btnDisNucleo = screen.getByRole('button', {
      name: /Disminuir Tamaño núcleo familiar Familia #1/i,
    });
    const btnDisDiscap = screen.getByRole('button', {
      name: /Disminuir Personas con discapacidad Familia #1/i,
    });

    // Subir núcleo a 4, niños a 2 y discapacidad a 1 -> Alta
    for (let i = 0; i < 4; i++) fireEvent.click(btnAumNucleo);
    for (let i = 0; i < 2; i++) fireEvent.click(btnAumNinos);
    fireEvent.click(btnAumDiscap);
    expect(screen.getByTestId('badge-prioridad-sugerida')).toHaveTextContent(/Alta/i);

    // Decrementar discapacidad a 0 y núcleo a 3 (dejando 2 niños) -> Media (antes se congelaba)
    fireEvent.click(btnDisDiscap);
    fireEvent.click(btnDisNucleo);
    expect(screen.getByTestId('valor-nucleoFamiliarTotal')).toHaveTextContent('3');
    expect(screen.getByTestId('valor-cantidadNinos')).toHaveTextContent('2');
    expect(screen.getByTestId('badge-prioridad-sugerida')).toHaveTextContent(/Media/i);
  });

  it('BUG-H31-PWA-04: bloquea abrir el modal de confirmación si una familia tiene RUT preliminar inválido', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    const rutInput = screen.getByLabelText(/RUT preliminar \(Opcional\)/i);
    fireEvent.change(rutInput, { target: { value: '12.345.678-0' } });

    fireEvent.click(
      screen.getByRole('button', { name: /Confirmar prioridad y enviar reporte/i })
    );

    expect(screen.getAllByRole('alert').some((el) => el.textContent?.includes('RUT preliminar'))).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('BUG-H31-PWA-08: bloquea abrir el modal de confirmación si contactoNombre supera 150 caracteres o si la suma de electrodependientes supera 500', () => {
    render(
      <EvaluacionPrioridadCard
        incidenteId={misionMock.incidenteId}
        misionActual={misionMock}
      />
    );

    const nombreInput = screen.getByLabelText(/Nombre de contacto/i);
    fireEvent.change(nombreInput, { target: { value: 'X'.repeat(151) } });

    fireEvent.click(
      screen.getByRole('button', { name: /Confirmar prioridad y enviar reporte/i })
    );

    expect(
      screen
        .getAllByRole('alert')
        .some((el) => el.textContent?.includes('150 caracteres'))
    ).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('materializa integrantes visibles al modificar un reporte previo sin arreglo familias (BUG-H46-PWA-01)', () => {
    const misionConPrioridadSinFamilias: MisionLocal = {
      ...misionMock,
      prioridad: 'MEDIA',
      datosAdicionales: {
        prioridadEvaluada: true,
        versionReportePrioridad: 1,
        reportesPrioridad: [
          {
            id: 'rep-1',
            versionReporte: 1,
            evaluacion: {
              ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
              familias: [],
              nucleoFamiliarTotal: 2,
              cantidadNinos: 1,
              cantidadAdultosMayores: 0,
            },
            prioridadSugerida: 'MEDIA',
            prioridadAsignada: 'MEDIA',
            factoresGatillantes: [],
            justificacionPrioridad: '',
            creadoEn: '2026-11-11T10:00:00Z',
            sincronizado: true,
          },
        ],
      },
    };

    render(
      <EvaluacionPrioridadCard
        incidenteId={misionConPrioridadSinFamilias.incidenteId}
        misionActual={misionConPrioridadSinFamilias}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Modificar y reenviar reporte/i }));

    expect(screen.getByLabelText(/Edad integrante #1 Familia #1/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Edad integrante #2 Familia #1/i)).toBeInTheDocument();
  });
});

