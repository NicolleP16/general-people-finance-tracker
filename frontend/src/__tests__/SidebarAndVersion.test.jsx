import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Sidebar from '../components/Sidebar';
import { APP_VERSION, formatAppVersion } from '../config/version';

describe('Sidebar y versión visible', () => {
  it('normaliza correctamente el formato del número de versión', () => {
    expect(formatAppVersion('1.0.0')).toBe('v1.0.0');
    expect(formatAppVersion('v2.3.1-45')).toBe('v2.3.1-45');
    expect(formatAppVersion('')).toBe('v1.0.0');
  });

  it('renderiza enlaces de navegación, marca el activo y muestra la versión visible', () => {
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <Sidebar isOpen={true} onClose={onClose} activeItem="Resumen" />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Resumen/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Movimientos/i })).toHaveAttribute(
      'href',
      '/movimientos'
    );
    expect(screen.getByTestId('app-version')).toHaveTextContent(`Versión ${APP_VERSION}`);

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
