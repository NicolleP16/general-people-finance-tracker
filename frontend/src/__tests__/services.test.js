import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import { getProfile } from '../services/authService';
import {
  getBudgetStatus,
  getExpensesByCategory,
  getMonthlyFlow,
  getRecentTransactions,
  getSummary as getDashboardSummary,
} from '../services/dashboardService';
import {
  createTransaction,
  deleteTransaction,
  getCategories,
  getSummary as getTransactionsSummary,
  getTransactions,
  updateTransaction,
} from '../services/transactionsService';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Servicios de API usando rutas relativas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('authService.getProfile consulta /auth/me/', async () => {
    api.get.mockResolvedValueOnce({ data: { id: 1, name: 'Laura' } });

    const profile = await getProfile();

    expect(api.get).toHaveBeenCalledWith('/auth/me/');
    expect(profile).toEqual({ id: 1, name: 'Laura' });
  });

  it('dashboardService consulta los endpoints de resumen con sus parámetros', async () => {
    api.get
      .mockResolvedValueOnce({ data: { balance: { amount: 100 } } })
      .mockResolvedValueOnce({ data: { series: [] } })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: { results: [{ id: 9 }] } });

    await expect(getDashboardSummary(10, 2026)).resolves.toEqual({ balance: { amount: 100 } });
    await expect(getMonthlyFlow(10, 2026, 6)).resolves.toEqual({ series: [] });
    await expect(getBudgetStatus(10, 2026)).resolves.toEqual([]);
    await expect(getExpensesByCategory(10, 2026)).resolves.toEqual([]);
    await expect(getRecentTransactions(5)).resolves.toEqual([{ id: 9 }]);

    expect(api.get).toHaveBeenNthCalledWith(1, '/finances/dashboard/summary/', {
      params: { month: 10, year: 2026 },
    });
    expect(api.get).toHaveBeenNthCalledWith(2, '/finances/dashboard/monthly-flow/', {
      params: { month: 10, year: 2026, months: 6 },
    });
    expect(api.get).toHaveBeenNthCalledWith(3, '/finances/dashboard/budget-status/', {
      params: { month: 10, year: 2026 },
    });
    expect(api.get).toHaveBeenNthCalledWith(4, '/finances/dashboard/expenses-by-category/', {
      params: { month: 10, year: 2026 },
    });
    expect(api.get).toHaveBeenNthCalledWith(5, '/finances/transactions/', {
      params: { page_size: 5 },
    });
  });

  it('transactionsService filtra parámetros vacíos y soporta respuestas paginadas o directas', async () => {
    api.get
      .mockResolvedValueOnce({ data: { results: [{ id: 1 }] } })
      .mockResolvedValueOnce({ data: [{ id: 2 }] });

    const paginated = await getTransactions({ type: 'expense', category: '' });
    const direct = await getTransactions();

    expect(api.get).toHaveBeenNthCalledWith(1, '/finances/transactions/', {
      params: { type: 'expense' },
    });
    expect(api.get).toHaveBeenNthCalledWith(2, '/finances/transactions/', {
      params: {},
    });
    expect(paginated).toEqual([{ id: 1 }]);
    expect(direct).toEqual([{ id: 2 }]);
  });

  it('transactionsService ejecuta CRUD y categorías mediante api', async () => {
    api.get
      .mockResolvedValueOnce({ data: { balance: 250 } })
      .mockResolvedValueOnce({ data: { results: [{ id: 3, name: 'Salario' }] } });
    api.post.mockResolvedValueOnce({ data: { id: 10, amount: 50000 } });
    api.patch.mockResolvedValueOnce({ data: { id: 10, amount: 65000 } });
    api.delete.mockResolvedValueOnce({});

    await expect(getTransactionsSummary()).resolves.toEqual({ balance: 250 });
    await expect(getCategories()).resolves.toEqual([{ id: 3, name: 'Salario' }]);
    await expect(createTransaction({ amount: 50000 })).resolves.toEqual({ id: 10, amount: 50000 });
    await expect(updateTransaction(10, { amount: 65000 })).resolves.toEqual({
      id: 10,
      amount: 65000,
    });
    await deleteTransaction(10);

    expect(api.get).toHaveBeenNthCalledWith(1, '/finances/transactions/summary/');
    expect(api.get).toHaveBeenNthCalledWith(2, '/finances/categories/');
    expect(api.post).toHaveBeenCalledWith('/finances/transactions/', { amount: 50000 });
    expect(api.patch).toHaveBeenCalledWith('/finances/transactions/10/', { amount: 65000 });
    expect(api.delete).toHaveBeenCalledWith('/finances/transactions/10/');
  });

  it('transactionsService rechaza IDs inválidos o con traversal antes de llamar a la API', async () => {
    const invalidIds = ['../admin', '10?admin=true', '10abc', '0', -5, null, undefined, ''];

    for (const invalidId of invalidIds) {
      await expect(updateTransaction(invalidId, { amount: 1000 })).rejects.toThrow(
        'ID de transacción inválido'
      );
      await expect(deleteTransaction(invalidId)).rejects.toThrow('ID de transacción inválido');
    }

    expect(api.patch).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });
});
