import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import {
  createBudget,
  deleteBudget,
  getExceededBudgetsCount,
  updateBudget,
} from '../services/budgetsService';
import { createCategory, deleteCategory, updateCategory } from '../services/categoriesService';
import { exportTransactions } from '../services/transactionsService';

vi.mock('../api/axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('Servicios de presupuestos, categorías y exportación', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockResolvedValue({ data: { id: 1 } });
    api.patch.mockResolvedValue({ data: { id: 1 } });
    api.delete.mockResolvedValue({});
  });

  it('crean, editan y eliminan en su endpoint', async () => {
    await expect(createBudget({ month: 11 })).resolves.toEqual({ id: 1 });
    await expect(createCategory({ name: 'Ocio' })).resolves.toEqual({ id: 1 });
    await updateBudget(1, { amount_limit: 5 });
    await updateCategory(2, { name: 'Salud' });
    await deleteBudget(1);
    await deleteCategory(2);

    expect(api.post).toHaveBeenCalledWith('/finances/budgets/', { month: 11 });
    expect(api.post).toHaveBeenCalledWith('/finances/categories/', { name: 'Ocio' });
    expect(api.patch).toHaveBeenCalledWith('/finances/budgets/1/', { amount_limit: 5 });
    expect(api.patch).toHaveBeenCalledWith('/finances/categories/2/', { name: 'Salud' });
    expect(api.delete).toHaveBeenCalledWith('/finances/budgets/1/');
    expect(api.delete).toHaveBeenCalledWith('/finances/categories/2/');
    await expect(deleteBudget('../1')).rejects.toThrow('ID de presupuesto inválido');
  });

  it('cuenta solo los presupuestos superados', async () => {
    api.get.mockResolvedValueOnce({
      data: [{ status: 'ok' }, { status: 'warning' }, { status: 'exceeded' }],
    });

    await expect(getExceededBudgetsCount()).resolves.toBe(1);
  });

  it('exporta sin filtros vacíos y toma el nombre de la cabecera', async () => {
    const blob = new Blob(['fecha']);
    api.get
      .mockResolvedValueOnce({
        data: blob,
        headers: { 'content-disposition': 'attachment; filename="movimientos_2026-10.csv"' },
      })
      .mockResolvedValueOnce({ data: blob });

    await expect(exportTransactions({ category: '3', search: '' })).resolves.toEqual({
      blob,
      filename: 'movimientos_2026-10.csv',
    });
    await expect(exportTransactions()).resolves.toEqual({ blob, filename: 'movimientos.csv' });
    expect(api.get).toHaveBeenNthCalledWith(1, '/finances/transactions/export/', {
      params: { category: '3' },
      responseType: 'blob',
    });
  });
});
