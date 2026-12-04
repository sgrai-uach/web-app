import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FamiliasTerrenoSection } from '../FamiliasTerrenoSection';
import type { FamiliaAfectadaItem } from '@/types/offline';

function crearFamiliaBase(overrides: Partial<FamiliaAfectadaItem> = {}): FamiliaAfectadaItem {
  return {
    id: 'fam-1',
    referencia: 'Familia Soto',
    nucleoFamiliarTotal: 2,
    cantidadNinos: 0,
    cantidadAdultosMayores: 0,
    personasDiscapacitadas: 0,
    personasElectrodependientes: 0,
    mascotasAfectadas: 0,
    nivelCompromisoVivienda: 'SIN_DANO',
    contactoNombre: '',
    contactoTelefono: '',
    contactoRut: '',
    ...overrides,
  };
}

describe('FamiliasTerrenoSection', () => {
  it('impone piso mínimo 1 en Tamaño núcleo familiar cuando contactoObligatorio es true (BUG-H31-PWA-05)', () => {
    const onChange = vi.fn();
    render(
      <FamiliasTerrenoSection
        familias={[crearFamiliaBase({ nucleoFamiliarTotal: 1 })]}
        contactoObligatorio={true}
        onChange={onChange}
      />
    );

    const btnDisminuir = screen.getByRole('button', {
      name: /Disminuir Tamaño núcleo familiar Familia #1/i,
    }) as HTMLButtonElement;
    expect(btnDisminuir.disabled).toBe(true);
  });

  it('limita electrodependientes a un máximo de 500 incluso si el núcleo es mayor (BUG-H31-PWA-04)', () => {
    const onChange = vi.fn();
    render(
      <FamiliasTerrenoSection
        familias={[
          crearFamiliaBase({
            nucleoFamiliarTotal: 600,
            personasElectrodependientes: 500,
          }),
        ]}
        onChange={onChange}
      />
    );

    const btnAumentarElectro = screen.getByRole('button', {
      name: /Aumentar Personas electrodependientes Familia #1/i,
    }) as HTMLButtonElement;
    expect(btnAumentarElectro.disabled).toBe(true);
  });

  it('renderiza errores de coherencia demográfica para niños, discapacidad y electrodependientes (BUG-H31-PWA-05)', () => {
    render(
      <FamiliasTerrenoSection
        familias={[
          crearFamiliaBase({
            nucleoFamiliarTotal: 2,
            cantidadNinos: 3,
            personasDiscapacitadas: 3,
            personasElectrodependientes: 3,
          }),
        ]}
        onChange={vi.fn()}
      />
    );

    const alertas = screen.getAllByRole('alert').map((el) => el.textContent);
    expect(alertas.some((t) => t?.includes('niños y adultos mayores'))).toBe(true);
    expect(alertas.some((t) => t?.includes('discapacidad'))).toBe(true);
    expect(alertas.some((t) => t?.includes('electrodependientes'))).toBe(true);
  });

  it('muestra error cuando el RUT preliminar es inválido y permite añadir/quitar familias (BUG-H31-PWA-06)', () => {
    const onChange = vi.fn();
    render(
      <FamiliasTerrenoSection
        familias={[
          crearFamiliaBase({
            contactoNombre: 'Ana',
            contactoTelefono: '+56911111111',
            contactoRut: '12.345.678-0',
          }),
        ]}
        contactoObligatorio={true}
        permitirListaVacia={true}
        onChange={onChange}
      />
    );

    expect(screen.getByText(/El RUT preliminar ingresado no es válido/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Añadir otra familia afectada/i }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /Eliminar Familia #1/i }));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1]?.[0]).toHaveLength(0);
  });

  it('BUG-H31-PWA-08: aplica maxLength en inputs de contacto y muestra alerta si exceden el límite', () => {
    render(
      <FamiliasTerrenoSection
        familias={[
          crearFamiliaBase({
            contactoNombre: 'A'.repeat(151),
            contactoTelefono: '9'.repeat(51),
            contactoRut: '1'.repeat(21),
          }),
        ]}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/Nombre de contacto/i)).toHaveAttribute('maxlength', '150');
    expect(screen.getByLabelText(/Teléfono de contacto/i)).toHaveAttribute('maxlength', '50');
    expect(screen.getByLabelText(/RUT preliminar/i)).toHaveAttribute('maxlength', '20');

    const alertas = screen.getAllByRole('alert').map((el) => el.textContent);
    expect(alertas.some((t) => t?.includes('150 caracteres'))).toBe(true);
    expect(alertas.some((t) => t?.includes('50 caracteres'))).toBe(true);
    expect(alertas.some((t) => t?.includes('20 caracteres'))).toBe(true);
  });
});
