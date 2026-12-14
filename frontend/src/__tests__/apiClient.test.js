import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, { API_BASE_URL } from '../api/axios';

describe('Cliente Axios (/api/...)', () => {
  const originalAdapter = api.defaults.adapter;
  const originalLocation = window.location;

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
  });

  it('usa /api como baseURL por defecto en lugar de localhost:8000', () => {
    expect(API_BASE_URL).toBe('/api');
    expect(api.defaults.baseURL).toBe('/api');
  });

  it('adjunta el token Bearer en Authorization cuando existe en localStorage', async () => {
    localStorage.setItem('access_token', 'jwt-token-123');
    const adapter = vi.fn(async (config) => ({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));
    api.defaults.adapter = adapter;

    await api.get('/auth/me/');

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(adapter.mock.calls[0][0].headers.Authorization).toBe('Bearer jwt-token-123');
  });

  it('no adjunta cabecera Authorization cuando no hay access_token', async () => {
    const adapter = vi.fn(async (config) => ({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));
    api.defaults.adapter = adapter;

    await api.get('/finances/categories/');

    expect(adapter.mock.calls[0][0].headers.Authorization).toBeUndefined();
  });

  it('refresca el token en 401 usando /api/auth/token/refresh/ y reintenta la petición', async () => {
    localStorage.setItem('access_token', 'expired-token');
    localStorage.setItem('refresh_token', 'valid-refresh');

    const adapter = vi
      .fn()
      .mockRejectedValueOnce({
        response: { status: 401 },
        config: { url: '/auth/me/', headers: {} },
      })
      .mockImplementationOnce(async (config) => ({
        data: { email: 'laura@ejemplo.com' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }));
    api.defaults.adapter = adapter;

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: { access: 'new-access-token' },
    });

    const response = await api.get('/auth/me/');

    expect(postSpy).toHaveBeenCalledWith('/api/auth/token/refresh/', {
      refresh: 'valid-refresh',
    });
    expect(localStorage.getItem('access_token')).toBe('new-access-token');
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(adapter.mock.calls[1][0].headers.Authorization).toBe('Bearer new-access-token');
    expect(response.data).toEqual({ email: 'laura@ejemplo.com' });
  });

  it('no intenta refrescar cuando el 401 proviene del endpoint de login', async () => {
    localStorage.setItem('refresh_token', 'valid-refresh');
    api.defaults.adapter = vi.fn().mockRejectedValueOnce({
      response: { status: 401 },
      config: { url: '/auth/login/', headers: {} },
    });
    const postSpy = vi.spyOn(axios, 'post');

    await expect(api.post('/auth/login/', { email: 'a@b.com', password: 'bad' })).rejects.toBeDefined();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('limpia sesión y redirige a /login si falla el refresh token', async () => {
    localStorage.setItem('access_token', 'expired-token');
    localStorage.setItem('refresh_token', 'broken-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Laura' }));

    Object.defineProperty(window, 'location', {
      value: { href: '/movimientos' },
      writable: true,
      configurable: true,
    });

    api.defaults.adapter = vi.fn().mockRejectedValueOnce({
      response: { status: 401 },
      config: { url: '/finances/transactions/', headers: {} },
    });
    vi.spyOn(axios, 'post').mockRejectedValueOnce(new Error('Refresh expired'));

    await expect(api.get('/finances/transactions/')).rejects.toBeDefined();

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
    expect(window.location.href).toBe('/login');
  });

  it('devuelve el 401 sin refrescar cuando no hay refresh token', async () => {
    api.defaults.adapter = vi.fn().mockRejectedValueOnce({
      response: { status: 401 },
      config: { url: '/finances/transactions/', headers: {} },
    });
    const postSpy = vi.spyOn(axios, 'post');

    await expect(api.get('/finances/transactions/')).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('reintenta aunque la petición original no tenga cabeceras', async () => {
    localStorage.setItem('refresh_token', 'valid-refresh');
    api.defaults.adapter = vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 401 }, config: { url: '/auth/me/' } })
      .mockImplementationOnce(async (config) => ({ data: 'ok', status: 200, headers: {}, config }));
    vi.spyOn(axios, 'post').mockResolvedValueOnce({ data: { access: 'new-access-token' } });

    await expect(api.get('/auth/me/')).resolves.toMatchObject({ data: 'ok' });
    expect(api.defaults.adapter.mock.calls[1][0].headers.Authorization).toBe(
      'Bearer new-access-token'
    );
  });

  it('propaga los errores de red, que no traen respuesta ni configuración', async () => {
    api.defaults.adapter = vi.fn().mockRejectedValueOnce(new Error('Network Error'));

    await expect(api.get('/auth/me/')).rejects.toThrow('Network Error');
  });

  it('propaga un error ocurrido al preparar la petición', async () => {
    const failing = api.interceptors.request.use(() => Promise.reject(new Error('Sin preparar')));

    await expect(api.get('/auth/me/')).rejects.toThrow('Sin preparar');
    api.interceptors.request.eject(failing);
  });
});
