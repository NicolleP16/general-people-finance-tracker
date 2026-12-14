import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BudgetsPage from '../pages/BudgetsPage';
import { createBudget, deleteBudget, updateBudget } from '../services/budgetsService';
import { getBudgetStatus } from '../services/dashboardService';
import { getCategories } from '../services/transactionsService';
import { getCurrentMonthKey, parseMonthKey } from '../utils/months';

vi.mock('../services/budgetsService', () => ({
  createBudget: vi.fn(),
  updateBudget: vi.fn(),
  deleteBudget: vi.fn(),
  getExceededBudgetsCount: vi.fn().mockResolvedValue(0),
}));
vi.mock('../services/dashboardService', () => ({ getBudgetStatus: vi.fn() }));
vi.mock('../services/transactionsService', () => ({ getCategories: vi.fn() }));

const budget = (id, name, spent, status) => ({
  id,
  category_id: id,
  name,
  spent,
  limit: 100000,
  used_pct: spent / 1000,
  status,
});

describe('Presupuestos (HU-05 y HU-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBudgetStatus.mockResolvedValue([
      budget(1, 'Salud', 79990, 'ok'),
      budget(2, 'Ocio', 80000, 'warning'),
      budget(3, 'Transporte', 100000, 'exceeded'),
    ]);
    getCategories.mockResolvedValue([
      { id: 2, name: 'Ocio', type: 'expense' },
      { id: 4, name: 'Mascotas', type: 'expense' },
      { id: 5, name: 'Salario', type: 'income' },
    ]);
  });

  it('muestra el color y el texto según el estado', async () => {
    render(<BudgetsPage />);

    const rows = await screen.findAllByTestId('budget-row');
    expect(rows[0]).toHaveTextContent('En orden');
    expect(rows[1]).toHaveTextContent('Estás cerca del límite');
    expect(rows[1].querySelector('.bg-highlight')).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('Presupuesto superado');
    expect(rows[2].querySelector('.bg-expense')).toBeInTheDocument();
  });

  it('crea un presupuesto solo con categorías de gasto y monto positivo', async () => {
    createBudget.mockResolvedValueOnce({ id: 9 });
    render(<BudgetsPage />);
    await screen.findAllByTestId('budget-row');

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo presupuesto' }));
    expect(screen.queryByRole('option', { name: 'Salario' })).not.toBeInTheDocument();

    const save = screen.getByRole('button', { name: 'Guardar' });
    fireEvent.change(screen.getByLabelText('Categoría de gasto'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Límite mensual ($)'), { target: { value: '0' } });
    expect(screen.getByText('El presupuesto debe ser mayor que cero')).toBeInTheDocument();
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Límite mensual ($)'), { target: { value: '400000' } });
    fireEvent.click(save);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(createBudget).toHaveBeenCalledWith({
      category: '4',
      amount_limit: '400000',
      ...parseMonthKey(getCurrentMonthKey()),
    });
    expect(getBudgetStatus).toHaveBeenCalledTimes(2);
  });

  it('ofrece editar el presupuesto existente si la categoría ya tiene uno', async () => {
    updateBudget.mockResolvedValueOnce({ id: 2 });
    render(<BudgetsPage />);
    await screen.findAllByTestId('budget-row');

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo presupuesto' }));
    fireEvent.change(screen.getByLabelText('Categoría de gasto'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Editar el existente' }));

    expect(screen.getByRole('dialog', { name: 'Editar presupuesto' })).toBeInTheDocument();
    expect(screen.getByLabelText('Límite mensual ($)')).toHaveValue(100000);

    fireEvent.change(screen.getByLabelText('Límite mensual ($)'), { target: { value: '150000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(updateBudget).toHaveBeenCalledWith(2, { amount_limit: '150000' }));
  });

  it('muestra el error de la API sin cerrar el formulario', async () => {
    updateBudget.mockRejectedValueOnce({ response: { data: { amount_limit: ['Muy grande'] } } });
    render(<BudgetsPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Ocio' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Muy grande');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('elimina solo después de confirmar y avisa si falla', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    deleteBudget.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce();
    render(<BudgetsPage />);
    const button = await screen.findByRole('button', { name: 'Eliminar Ocio' });

    fireEvent.click(button);
    expect(deleteBudget).not.toHaveBeenCalled();

    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo eliminar');

    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(deleteBudget).toHaveBeenCalledWith(2);
    confirmSpy.mockRestore();
  });

  it('cambia de mes y muestra el estado vacío y el error de carga', async () => {
    render(<BudgetsPage />);
    await screen.findAllByTestId('budget-row');

    getBudgetStatus.mockResolvedValueOnce([]);
    fireEvent.change(screen.getByLabelText('Mes'), { target: { value: '2026-10' } });
    await screen.findByText('No hay presupuestos para este mes');
    expect(getBudgetStatus).toHaveBeenLastCalledWith(10, 2026);

    getBudgetStatus.mockRejectedValueOnce(new Error('Network error'));
    fireEvent.change(screen.getByLabelText('Mes'), { target: { value: '2026-09' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar');
  });

  it.each([
    ['responde', () => Promise.resolve([])],
    ['falla', () => Promise.reject(new Error('Network error'))],
  ])('ignora los datos si la API %s después de salir de la página', async (_, answer) => {
    const pending = answer();
    getBudgetStatus.mockReturnValueOnce(pending);

    const { container, unmount } = render(<BudgetsPage />);
    unmount();
    await act(() => pending.catch(() => {}));

    expect(container).toBeEmptyDOMElement();
  });

  it('abre y cierra el menú lateral', async () => {
    const { container } = render(<BudgetsPage />);
    await screen.findAllByTestId('budget-row');

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const backdrop = container.querySelector('.fixed.inset-0');
    expect(backdrop).toBeInTheDocument();

    fireEvent.click(backdrop);
    expect(container.querySelector('.fixed.inset-0')).not.toBeInTheDocument();
  });
});
