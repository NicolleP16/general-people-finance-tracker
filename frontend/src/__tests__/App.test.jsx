import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import App from '../App';

vi.mock('../api/axios', () => ({ default: { get: vi.fn() } }));

const openRoute = (path) => {
  window.history.pushState({}, '', path);
  render(<App />);
};

describe('Rutas de la aplicación', () => {
  beforeEach(() => {
    localStorage.clear();
    api.get.mockImplementation((url) =>
      Promise.resolve({ data: url === '/auth/me/' ? { id: 1, name: 'Laura' } : [] })
    );
  });

  it('pide iniciar sesión para entrar a una página protegida', async () => {
    openRoute('/presupuestos');

    expect(await screen.findByRole('button', { name: 'Ingresar a mi cuenta' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });

  it.each([
    ['/dashboard', 'Buenos días, Laura'],
    ['/summary', 'Buenos días, Laura'],
    ['/resumen', 'Buenos días, Laura'],
    ['/movimientos', 'Movimientos'],
    ['/presupuestos', 'Presupuestos'],
    ['/categorias', 'Categorías'],
    ['/no-existe', 'Movimientos'],
  ])('muestra la página de %s', async (path, title) => {
    localStorage.setItem('access_token', 'token');
    openRoute(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('arranca en el elemento root del documento', async () => {
    window.history.pushState({}, '', '/login');
    document.body.innerHTML = '<div id="root"></div>';

    await act(() => import('../main.jsx'));

    expect(screen.getByRole('button', { name: 'Ingresar a mi cuenta' })).toBeInTheDocument();
  });
});
