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

  it('permite agregar integrantes con sexo H/M y edad, recalculando núcleo y NNA automáticamente (H46)', () => {
    const onChange = vi.fn();
    render(
      <FamiliasTerrenoSection
        familias={[
          crearFamiliaBase({
            integrantes: [
              { id: 'i-1', sexo: 'H', edad: 40 },
              { id: 'i-2', sexo: 'M', edad: 10 },
            ],
            nucleoFamiliarTotal: 2,
            cantidadNinos: 1,
          }),
        ]}
        onChange={onChange}
      />
    );

    expect(screen.getByText(/Adultas: 1 H \/ 0 M/i)).toBeInTheDocument();
    expect(screen.getByText(/NNA \(<18\): 0 H \/ 1 M/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Agregar integrante/i }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const actualizado = onChange.mock.calls[0]?.[0]?.[0];
    expect(actualizado.integrantes).toHaveLength(3);
    expect(actualizado.nucleoFamiliarTotal).toBe(3);

    const edadInput = screen.getByLabelText(/Edad integrante #1 Familia #1/i);
    fireEvent.change(edadInput, { target: { value: '70' } });
    expect(onChange).toHaveBeenCalledTimes(2);
    const trasEdad = onChange.mock.calls[1]?.[0]?.[0];
    expect(trasEdad.cantidadAdultosMayores).toBe(1);
  });

  it('muestra de inmediato la casilla de sexo y edad al incrementar Tamaño núcleo familiar y sincroniza etarios y decrementos', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <FamiliasTerrenoSection
        familias={[crearFamiliaBase({ nucleoFamiliarTotal: 0 })]}
        onChange={onChange}
      />
    );

    expect(
      screen.queryByRole('group', { name: /Sexo integrante #1 Familia #1/i })
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Aumentar Tamaño núcleo familiar Familia #1/i })
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    const famCon1 = onChange.mock.calls[0]?.[0]?.[0] as FamiliaAfectadaItem;
    expect(famCon1.nucleoFamiliarTotal).toBe(1);
    expect(famCon1.integrantes).toHaveLength(1);
    expect(famCon1.integrantes?.[0]?.sexo).toBe('H');

    rerender(<FamiliasTerrenoSection familias={[famCon1]} onChange={onChange} />);
    const grupoSexo = screen.getByRole('group', { name: /Sexo integrante #1 Familia #1/i });
    expect(grupoSexo).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mujer \(M\)/i }));
    const famMujer = onChange.mock.calls[1]?.[0]?.[0] as FamiliaAfectadaItem;
    expect(famMujer.integrantes?.[0]?.sexo).toBe('M');

    rerender(<FamiliasTerrenoSection familias={[famMujer]} onChange={onChange} />);
    fireEvent.click(
      screen.getByRole('button', { name: /Aumentar Cantidad de niños Familia #1/i })
    );
    const famConNino = onChange.mock.calls[2]?.[0]?.[0] as FamiliaAfectadaItem;
    expect(famConNino.cantidadNinos).toBe(1);
    expect(famConNino.integrantes?.[0]?.sexo).toBe('M');
    expect(famConNino.integrantes?.[0]?.edad).toBeLessThan(18);

    rerender(<FamiliasTerrenoSection familias={[famConNino]} onChange={onChange} />);
    fireEvent.click(
      screen.getByRole('button', { name: /Aumentar Tamaño núcleo familiar Familia #1/i })
    );
    const famCon2 = onChange.mock.calls[3]?.[0]?.[0] as FamiliaAfectadaItem;
    expect(famCon2.nucleoFamiliarTotal).toBe(2);
    expect(famCon2.integrantes).toHaveLength(2);

    rerender(<FamiliasTerrenoSection familias={[famCon2]} onChange={onChange} />);
    fireEvent.click(
      screen.getByRole('button', { name: /Disminuir Tamaño núcleo familiar Familia #1/i })
    );
    const famRecortada = onChange.mock.calls[4]?.[0]?.[0] as FamiliaAfectadaItem;
    expect(famRecortada.nucleoFamiliarTotal).toBe(1);
    expect(famRecortada.integrantes).toHaveLength(1);
    expect(famRecortada.cantidadNinos).toBe(1);
  });

  it('permite vaciar Edad sin reclasificar a NNA y bloquea quitar integrante mínimo (BUG-H46-PWA-01, BUG-H46-PWA-03)', () => {
    const onChange = vi.fn();
    const famAdulto: FamiliaAfectadaItem = {
      id: 'fam-1',
      referencia: '',
      nucleoFamiliarTotal: 1,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 1,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: 'SIN_DANO',
      integrantes: [{ id: 'int-1', sexo: 'H', edad: 30 }],
    };

    render(
      <FamiliasTerrenoSection
        familias={[famAdulto]}
        contactoObligatorio={true}
        onChange={onChange}
      />
    );

    const btnQuitar = screen.getByRole('button', {
      name: /Quitar integrante #1 Familia #1/i,
    });
    expect(btnQuitar).toBeDisabled();

    const inputEdad = screen.getByLabelText(/Edad integrante #1 Familia #1/i) as HTMLInputElement;
    fireEvent.change(inputEdad, { target: { value: '' } });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(inputEdad, { target: { value: '45' } });
    fireEvent.blur(inputEdad);
    const ultimoCall = onChange.mock.calls.at(-1)?.[0]?.[0] as FamiliaAfectadaItem;
    expect(ultimoCall.integrantes?.[0]?.edad).toBe(45);
    expect(ultimoCall.cantidadNinos).toBe(0);
  });
});
