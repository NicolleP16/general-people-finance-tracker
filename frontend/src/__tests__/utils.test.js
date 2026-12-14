import { describe, expect, it } from 'vitest';
import { getApiError, parseId } from '../utils/api';
import { getMonthLabel, getMonthOptions, getMonthRange } from '../utils/months';

describe('utils/months', () => {
  it('calcula el primer y el último día, también en febrero bisiesto', () => {
    expect(getMonthRange('2026-10')).toEqual({ start_date: '2026-10-01', end_date: '2026-10-31' });
    expect(getMonthRange('2026-02').end_date).toBe('2026-02-28');
    expect(getMonthRange('2028-02').end_date).toBe('2028-02-29');
  });

  it('agrega meses futuros y el mes elegido si está fuera del rango', () => {
    expect(getMonthOptions()).toHaveLength(36);
    expect(getMonthOptions(undefined, 1)).toHaveLength(37);
    expect(getMonthOptions('2001-01').at(-1)).toEqual({ value: '2001-01', label: 'Enero 2001' });
    expect(getMonthLabel('2026-12')).toBe('Diciembre 2026');
  });
});

describe('utils/api', () => {
  it('toma el primer mensaje de la API o el texto por defecto', () => {
    const withData = (data) => ({ response: { data } });

    expect(getApiError(withData({ name: ['La categoría ya existe'] }), 'x')).toBe(
      'La categoría ya existe'
    );
    expect(getApiError(withData({ error: 'En uso' }), 'x')).toBe('En uso');
    expect(getApiError(withData('<html>500</html>'), 'x')).toBe('x');
    expect(getApiError(withData({}), 'x')).toBe('x');
    expect(getApiError(new Error('Network error'), 'x')).toBe('x');
  });

  it('acepta solo identificadores enteros positivos', () => {
    expect(parseId('7', 'categoría')).toBe(7);
    for (const id of ['../admin', '1.5', '0', -1, null, '99999999999999999999']) {
      expect(() => parseId(id, 'categoría')).toThrow('ID de categoría inválido');
    }
  });
});
