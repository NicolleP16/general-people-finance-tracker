import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MovementsPage from '../pages/MovementsPage';
import { getMonthlyFlow, getSummary } from '../services/dashboardService';
import {
  createTransaction,
  deleteTransaction,
  getCategories,
  getTransactions,
  updateTransaction,
} from '../services/transactionsService';

vi.mock('../services/transactionsService', () => ({
  getTransactions: vi.fn(),
  createTransaction: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  getCategories: vi.fn(),
}));

vi.mock('../services/budgetsService', () => ({
  getExceededBudgetsCount: vi.fn().mockResolvedValue(0),
}));

vi.mock('../services/dashboardService', () => ({
  getSummary: vi.fn(),
  getMonthlyFlow: vi.fn(),
}));

const sampleTransactions = [
  {
    id: 1,
    type: 'expense',
    amount: 75000,
    category: 1,
    category_name: 'Alimentación',
    description: 'Compra semanal',
    transaction_date: '2026-10-12',
  },
  {
    id: 2,
    type: 'income',
    amount: 2000000,
    category: 2,
    category_name: 'Salario',
    description: 'Pago quincenal',
    transaction_date: '2026-10-10',
  },
];

const sampleCategories = [
  { id: 1, name: 'Alimentación', type: 'expense' },
  { id: 2, name: 'Salario', type: 'income' },
];

const sampleSummary = {
  balance: { amount: 1925000 },
  incomes: { amount: 2000000 },
  expenses: { amount: 75000 },
  savings: { amount: 1925000, pct_of_income: 96.3 },
};

const sampleFlow = {
  series: [{ month: '2026-10', incomes: 2000000, expenses: 75000 }],
  period_balance: 1925000,
  balance_change_pct: 10,
};

const renderMovements = () =>
  render(
    <MemoryRouter>
      <MovementsPage />
    </MemoryRouter>
  );

describe('MovementsPage (flujo completo)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTransactions.mockResolvedValue(sampleTransactions);
    getCategories.mockResolvedValue(sampleCategories);
    getSummary.mockResolvedValue(sampleSummary);
    getMonthlyFlow.mockResolvedValue(sampleFlow);
    createTransaction.mockResolvedValue({ id: 3 });
    updateTransaction.mockResolvedValue({ id: 1 });
    deleteTransaction.mockResolvedValue();
  });

  it('carga movimientos, resumen y permite filtrar por búsqueda y tipo', async () => {
    renderMovements();

    await screen.findByText('Compra semanal');
    expect(screen.getByText('Pago quincenal')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Buscar movimiento...'), {
      target: { value: 'quincenal' },
    });

    expect(screen.queryByText('Compra semanal')).not.toBeInTheDocument();
    expect(screen.getByText('Pago quincenal')).toBeInTheDocument();

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'income' } });

    await waitFor(() => {
      expect(getTransactions).toHaveBeenCalledWith({ type: 'income', category: '' });
    });
  });

  it('crea, edita y elimina transacciones conectándose con los servicios', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);

    renderMovements();
    await screen.findByText('Compra semanal');

    // Crear transacción
    fireEvent.click(screen.getByRole('button', { name: /Añadir movimiento/i }));
    fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '30000' } });
    fireEvent.change(screen.getByLabelText(/Categoría/i), { target: { value: '1' } });
    fireEvent.change(screen.getByPlaceholderText(/Almuerzo de trabajo/i), {
      target: { value: 'Café' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar/i }));

    await waitFor(() => {
      expect(createTransaction).toHaveBeenCalledTimes(1);
    });

    // Editar transacción
    fireEvent.click(screen.getByRole('button', { name: 'Editar Compra semanal' }));
    fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '80000' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar/i }));

    await waitFor(() => {
      expect(updateTransaction).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ amount: '80000' })
      );
    });

    // Eliminar transacción
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Compra semanal' }));

    await waitFor(() => {
      expect(deleteTransaction).toHaveBeenCalledWith(1);
    });
    confirmSpy.mockRestore();
  });

  it('muestra movimientos de respaldo si falla la conexión con el backend', async () => {
    getTransactions.mockRejectedValueOnce(new Error('Network error'));

    renderMovements();

    await screen.findByText('Supermercado semanal');
    expect(screen.getByText('Nómina quincenal')).toBeInTheDocument();
  });
});
