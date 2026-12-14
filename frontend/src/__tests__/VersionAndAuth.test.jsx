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

  const openPage = () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );
  };

  const fillAccount = () => {
    fireEvent.change(screen.getByPlaceholderText('laura@ejemplo.com'), {
      target: { value: 'laura@mail.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Mínimo 8 caracteres'), {
      target: { value: '12345678' },
    });
  };

  it('registra una cuenta nueva y entra a la aplicación', async () => {
    register.mockResolvedValueOnce({ id: 1, name: 'Laura' });
    openPage();

    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    fireEvent.change(screen.getByPlaceholderText('Laura Álvarez'), { target: { value: 'Laura' } });
    fillAccount();
    fireEvent.click(screen.getByRole('button', { name: 'Registrarme' }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/movimientos'));
    expect(register).toHaveBeenCalledWith('Laura', 'laura@mail.com', '12345678');
  });

  it.each([
    ['el correo', { response: { data: { email: ['Ya existe'] } } }, 'Email: Ya existe'],
    ['la contraseña', { response: { data: { password: ['Muy corta'] } } }, 'Contraseña: Muy corta'],
    ['otro dato', { response: { data: {} } }, 'Credenciales inválidas o datos incorrectos'],
    ['la conexión', {}, 'Error de conexión con el servidor'],
  ])('explica el error cuando falla %s', async (_, error, message) => {
    login.mockRejectedValueOnce(error);
    openPage();
    fillAccount();
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar a mi cuenta' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('borra el error al corregir los datos o cambiar de pestaña', async () => {
    login.mockRejectedValue({});
    openPage();
    const submit = async () => {
      fillAccount();
      fireEvent.click(screen.getByRole('button', { name: 'Ingresar a mi cuenta' }));
      await screen.findByText('Error de conexión con el servidor');
    };

    await submit();
    fireEvent.change(screen.getByPlaceholderText('laura@ejemplo.com'), {
      target: { value: 'otra@mail.com' },
    });
    expect(screen.queryByText('Error de conexión con el servidor')).not.toBeInTheDocument();

    await submit();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.queryByText('Error de conexión con el servidor')).not.toBeInTheDocument();
  });

  it('muestra y oculta la contraseña', () => {
    openPage();
    const password = screen.getByPlaceholderText('Mínimo 8 caracteres');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(password).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
