import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { useAuth } from '../context/useAuth';

vi.mock('../context/useAuth', () => ({
  useAuth: vi.fn(),
}));

const renderProtected = () =>
  render(
    <MemoryRouter initialEntries={['/movimientos']}>
      <Routes>
        <Route path="/login" element={<div>Pantalla de login</div>} />
        <Route
          path="/movimientos"
          element={
            <ProtectedRoute>
              <div>Contenido protegido</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra indicador de carga mientras verifica la sesión', () => {
    useAuth.mockReturnValue({ user: null, loading: true });

    const { container } = renderProtected();

    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.queryByText('Contenido protegido')).not.toBeInTheDocument();
  });

  it('redirige a /login cuando no hay usuario autenticado', () => {
    useAuth.mockReturnValue({ user: null, loading: false });

    renderProtected();

    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
    expect(screen.queryByText('Contenido protegido')).not.toBeInTheDocument();
  });

  it('renderiza la ruta hija cuando el usuario está autenticado', () => {
    useAuth.mockReturnValue({ user: { id: 1, name: 'Laura' }, loading: false });

    renderProtected();

    expect(screen.getByText('Contenido protegido')).toBeInTheDocument();
  });
});
