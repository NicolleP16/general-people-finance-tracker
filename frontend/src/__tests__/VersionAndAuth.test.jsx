import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_VERSION } from '../config/version';
import { useAuth } from '../context/useAuth';
import AuthPage from '../pages/AuthPage';

const mockNavigate = vi.fn();

vi.mock('../context/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

describe('AuthPage y versión visible para la demo', () => {
  const login = vi.fn();
  const register = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ login, register });
  });

  it('muestra el número de versión visible en la pantalla de autenticación', () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('app-version')).toHaveTextContent(`Versión ${APP_VERSION}`);
  });

  it('envía credenciales de login y navega a /movimientos', async () => {
    login.mockResolvedValueOnce({ id: 1, name: 'Laura' });

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('laura@ejemplo.com'), {
      target: { value: 'laura@mail.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Mínimo 8 caracteres'), {
      target: { value: '12345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar a mi cuenta/i }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith('laura@mail.com', '12345678');
    });
    expect(mockNavigate).toHaveBeenCalledWith('/movimientos');
  });

  it('valida nombre en registro y muestra errores devueltos por el backend', async () => {
    login.mockRejectedValueOnce({ response: { data: { detail: 'Credenciales inválidas' } } });

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('laura@ejemplo.com'), {
      target: { value: 'laura@mail.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Mínimo 8 caracteres'), {
      target: { value: 'wrongpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar a mi cuenta/i }));

    await screen.findByText('Credenciales inválidas');

    fireEvent.click(screen.getByRole('button', { name: /Crear cuenta/i }));
    fireEvent.change(screen.getByPlaceholderText('Laura Álvarez'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Registrarme/i }));

    await screen.findByText('Por favor ingresa tu nombre completo');
    expect(register).not.toHaveBeenCalled();
  });
});
