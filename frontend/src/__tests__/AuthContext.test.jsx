import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../context/useAuth';
import { getProfile } from '../services/authService';

vi.mock('../api/axios', () => ({
  default: {
    post: vi.fn(),
  },
}));

vi.mock('../services/authService', () => ({
  getProfile: vi.fn(),
}));

function AuthProbe() {
  const { user, loading, login, register, logout } = useAuth();

  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="user">{user ? user.email : 'anonymous'}</span>
      <button onClick={() => login('laura@mail.com', 'secret123')}>login</button>
      <button onClick={() => register('Laura', 'laura@mail.com', 'secret123')}>register</button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('inicia sin usuario cuando no hay token guardado', () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByTestId('loading')).toHaveTextContent('false');
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(getProfile).not.toHaveBeenCalled();
  });

  it('hidrata perfil desde /auth/me/ cuando existe access_token en localStorage', async () => {
    localStorage.setItem('access_token', 'token-abc');
    localStorage.setItem('user', '{json-invalido');
    getProfile.mockResolvedValueOnce({ id: 1, name: 'Laura', email: 'laura@mail.com' });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(getProfile).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('user')).toHaveTextContent('laura@mail.com');
    expect(JSON.parse(localStorage.getItem('user'))).toEqual({
      id: 1,
      name: 'Laura',
      email: 'laura@mail.com',
    });
  });

  it('guarda tokens y usuario en login, register y limpia sesión en logout', async () => {
    api.post
      .mockResolvedValueOnce({
        data: {
          access: 'access-1',
          refresh: 'refresh-1',
          user: { id: 1, name: 'Laura', email: 'laura@mail.com' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          access: 'access-2',
          refresh: 'refresh-2',
          user: { id: 2, name: 'Laura', email: 'nueva@mail.com' },
        },
      });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await act(async () => {
      screen.getByRole('button', { name: 'login' }).click();
    });
    expect(api.post).toHaveBeenCalledWith('/auth/login/', {
      email: 'laura@mail.com',
      password: 'secret123',
    });
    expect(localStorage.getItem('access_token')).toBe('access-1');
    expect(screen.getByTestId('user')).toHaveTextContent('laura@mail.com');

    await act(async () => {
      screen.getByRole('button', { name: 'register' }).click();
    });
    expect(api.post).toHaveBeenCalledWith('/auth/register/', {
      name: 'Laura',
      email: 'laura@mail.com',
      password: 'secret123',
    });
    expect(localStorage.getItem('access_token')).toBe('access-2');
    expect(screen.getByTestId('user')).toHaveTextContent('nueva@mail.com');

    await act(async () => {
      screen.getByRole('button', { name: 'logout' }).click();
    });
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
  });

  it.each([
    ['responde', () => Promise.resolve({ id: 1, email: 'tarde@mail.com' })],
    ['falla', () => Promise.reject(new Error('Network error'))],
  ])('ignora el perfil si %s después de cerrar la pantalla', async (_, answer) => {
    localStorage.setItem('access_token', 'token-abc');
    const profile = answer();
    getProfile.mockReturnValueOnce(profile);

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    ).unmount();
    await act(() => profile.catch(() => {}));

    expect(localStorage.getItem('user')).toBeNull();
  });
});
