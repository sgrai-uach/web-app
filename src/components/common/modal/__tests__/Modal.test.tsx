import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Modal, ModalAlertBox, ModalSectionCard } from '../index';

describe('Modal estándar SGRAI-PWA', () => {
  it('no renderiza nada cuando isOpen es false', () => {
    const { container } = render(
      <Modal isOpen={false} onClose={vi.fn()} title="Oculto">
        Contenido
      </Modal>
    );
    expect(container.firstChild).toBeNull();
  });

  it('renderiza diálogo accesible, secciones y botones de footer', () => {
    render(
      <Modal
        isOpen={true}
        onClose={vi.fn()}
        title="Confirmar Acción"
        subtitle="MIS-2026-001"
        headerBadges={<span>En curso</span>}
        footerNote="Nota inferior"
        footerActions={<button type="button">Confirmar</button>}
      >
        <ModalAlertBox variant="info">Aviso operativo</ModalAlertBox>
        <ModalSectionCard title="Detalle">Contenido</ModalSectionCard>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const titleEl = screen.getByText('Confirmar Acción');
    const badgeEl = screen.getByText('En curso');
    expect(titleEl).toBeInTheDocument();
    expect(badgeEl).toBeInTheDocument();
    expect(
      titleEl.compareDocumentPosition(badgeEl) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByText('MIS-2026-001')).toBeInTheDocument();
    expect(screen.getByText('Aviso operativo')).toBeInTheDocument();
    expect(screen.getByText('Contenido')).toBeInTheDocument();
    expect(screen.getByText('Nota inferior')).toBeInTheDocument();
  });

  it('soporta variante fullscreen y cierre con Escape respetando busy', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal
        isOpen={true}
        onClose={onClose}
        size="fullscreen"
        bodyPadding="none"
        title="Mapa"
        closeButtonLabel="Cerrar visor"
      >
        Mapa
      </Modal>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <Modal
        isOpen={true}
        onClose={onClose}
        busy={true}
        title="Mapa"
        closeButtonLabel="Cerrar visor"
      >
        Mapa
      </Modal>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Cerrar visor' })).toBeDisabled();
  });
});
