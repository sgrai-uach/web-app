import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MapaModal } from '../MapaModal';
import * as cuadrantesService from '@/services/cuadrantesService';

// Mock de dynamic import para MapaLeafletView
vi.mock('next/dynamic', () => ({
  default: () => {
    return function MockDynamicMap(props: {
      mostrarCuadrantes?: boolean;
      modoDaltonismo?: boolean;
    }) {
      return (
        <div
          data-testid="mock-leaflet-map"
          data-cuadrantes={String(Boolean(props.mostrarCuadrantes))}
          data-daltonismo={String(Boolean(props.modoDaltonismo))}
        >
          Mapa Renderizado
        </div>
      );
    };
  },
}));

describe('MapaModal — Visor cartográfico de emergencia', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(cuadrantesService, 'obtenerLimitesCuadrantesPwa').mockResolvedValue([]);
  });
  it('no renderiza nada cuando abierto es false', () => {
    const { container } = render(
      <MapaModal abierto={false} alCerrar={vi.fn()} latitud={-39.81} longitud={-73.24} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renderiza título, dirección y mapa cuando abierto es true', () => {
    const cerrarMock = vi.fn();
    render(
      <MapaModal
        abierto={true}
        alCerrar={cerrarMock}
        latitud={-39.8142}
        longitud={-73.2459}
        titulo="Emergencia Caída de árbol"
        direccion="Av. Alemania 600, Valdivia"
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Emergencia Caída de árbol')).toBeInTheDocument();
    expect(screen.getByText('Av. Alemania 600, Valdivia')).toBeInTheDocument();
    expect(screen.getByTestId('mock-leaflet-map')).toBeInTheDocument();
  });

  it('llama a alCerrar al hacer clic en el botón de cerrar', () => {
    const cerrarMock = vi.fn();
    render(
      <MapaModal
        abierto={true}
        alCerrar={cerrarMock}
        latitud={-39.8142}
        longitud={-73.2459}
      />
    );

    const botonCerrar = screen.getByRole('button', { name: /cerrar visor de mapa/i });
    fireEvent.click(botonCerrar);
    expect(cerrarMock).toHaveBeenCalledTimes(1);
  });

  it('permite alternar visibilidad de cuadrantes y modo texturas (daltonismo)', async () => {
    render(
      <MapaModal
        abierto={true}
        alCerrar={vi.fn()}
        latitud={-39.8142}
        longitud={-73.2459}
      />
    );

    const mapEl = screen.getByTestId('mock-leaflet-map');
    expect(mapEl).toHaveAttribute('data-cuadrantes', 'true');

    const btnTexturas = screen.getByRole('button', { name: /texturas/i });
    fireEvent.click(btnTexturas);
    expect(mapEl).toHaveAttribute('data-daltonismo', 'true');

    const btnCuadrantes = screen.getByRole('button', { name: /cuadrantes/i });
    fireEvent.click(btnCuadrantes);
    expect(mapEl).toHaveAttribute('data-cuadrantes', 'false');

    await waitFor(() => {
      expect(cuadrantesService.obtenerLimitesCuadrantesPwa).toHaveBeenCalledTimes(1);
    });
  });
});
