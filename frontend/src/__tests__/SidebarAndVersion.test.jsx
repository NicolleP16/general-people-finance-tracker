import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Sidebar from '../components/Sidebar';
import { APP_VERSION, formatAppVersion } from '../config/version';
import { getExceededBudgetsCount } from '../services/budgetsService';

vi.mock('../services/budgetsService', () => ({
  getExceededBudgetsCount: vi.fn().mockResolvedValue(0),
}));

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

  it('muestra cuántos presupuestos están superados y lo actualiza con refreshKey', async () => {
    getExceededBudgetsCount.mockResolvedValueOnce(3);
    const { rerender } = render(<Sidebar isOpen={true} onClose={() => {}} refreshKey={1} />);

    expect(await screen.findByTitle('Presupuestos superados este mes')).toHaveTextContent('3');

    rerender(<Sidebar isOpen={true} onClose={() => {}} refreshKey={2} />);
    await waitFor(() => {
      expect(screen.queryByTitle('Presupuestos superados este mes')).not.toBeInTheDocument();
    });
  });

  it('no muestra el contador si la consulta falla', async () => {
    getExceededBudgetsCount.mockRejectedValueOnce(new Error('Network error'));
    render(<Sidebar isOpen={true} onClose={() => {}} />);

    await waitFor(() => expect(getExceededBudgetsCount).toHaveBeenCalled());
    expect(screen.queryByTitle('Presupuestos superados este mes')).not.toBeInTheDocument();
  });

  it.each([
    ['responde', () => Promise.resolve(2)],
    ['falla', () => Promise.reject(new Error('Network error'))],
  ])('ignora los datos si la API %s después de cerrar el menú', async (_, answer) => {
    const pending = answer();
    getExceededBudgetsCount.mockReturnValueOnce(pending);

    const { container, unmount } = render(<Sidebar isOpen onClose={() => {}} />);
    unmount();
    await act(() => pending.catch(() => {}));

    expect(container).toBeEmptyDOMElement();
  });
});
