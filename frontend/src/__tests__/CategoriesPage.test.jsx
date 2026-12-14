import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TransactionModal from '../components/TransactionModal';
import CategoriesPage from '../pages/CategoriesPage';
import { createCategory, deleteCategory, updateCategory } from '../services/categoriesService';
import { getCategories } from '../services/transactionsService';

vi.mock('../services/budgetsService', () => ({
  getExceededBudgetsCount: vi.fn().mockResolvedValue(0),
}));
vi.mock('../services/categoriesService', () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));
vi.mock('../services/transactionsService', () => ({ getCategories: vi.fn() }));

describe('Categorías (HU-09)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCategories.mockResolvedValue([
      { id: 1, name: 'Ocio', type: 'expense', color: '#FB8C00' },
      { id: 2, name: 'Salario', type: 'income', color: '#43A047' },
    ]);
  });

  it('separa las categorías de gasto y de ingreso', async () => {
    render(<CategoriesPage />);

    await screen.findByText('Ocio');
    expect(within(screen.getByRole('region', { name: 'Gastos' })).getByText('Ocio')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Ingresos' })).getByText('Salario')
    ).toBeVisible();
  });

  it('crea una categoría y recarga la lista', async () => {
    createCategory.mockResolvedValueOnce({ id: 3 });
    render(<CategoriesPage />);
    await screen.findByText('Ocio');

    fireEvent.click(screen.getByRole('button', { name: 'Nueva categoría' }));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Mascotas' } });
    fireEvent.change(screen.getByLabelText('Color'), { target: { value: '#112233' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(createCategory).toHaveBeenCalledWith({
      name: 'Mascotas',
      type: 'expense',
      color: '#112233',
    });
    expect(getCategories).toHaveBeenCalledTimes(2);
  });

  it('muestra «La categoría ya existe» si el nombre está repetido', async () => {
    createCategory.mockRejectedValueOnce({
      response: { data: { name: ['La categoría ya existe'] } },
    });
    render(<CategoriesPage />);
    await screen.findByText('Ocio');

    fireEvent.click(screen.getByRole('button', { name: 'Nueva categoría' }));
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Ocio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La categoría ya existe');
  });

  it('renombra una categoría sin dejar cambiar su tipo', async () => {
    updateCategory.mockResolvedValueOnce({ id: 1 });
    render(<CategoriesPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Ocio' }));
    expect(screen.getByLabelText('Tipo')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Entretenimiento' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(updateCategory).toHaveBeenCalledWith(1, {
        name: 'Entretenimiento',
        color: '#FB8C00',
      })
    );
  });

  it('pide confirmación y explica por qué no se puede eliminar una categoría en uso', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    const message = 'No puedes eliminar una categoría con movimientos asociados';
    deleteCategory
      .mockRejectedValueOnce({ response: { data: { error: message } } })
      .mockResolvedValueOnce();
    render(<CategoriesPage />);
    const button = await screen.findByRole('button', { name: 'Eliminar Ocio' });

    fireEvent.click(button);
    expect(deleteCategory).not.toHaveBeenCalled();

    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);

    fireEvent.click(button);
    await waitFor(() => expect(getCategories).toHaveBeenCalledTimes(2));
    confirmSpy.mockRestore();
  });

  it('avisa si no se pueden cargar', async () => {
    getCategories.mockRejectedValueOnce(new Error('Network error'));
    render(<CategoriesPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar');
  });

  it('el formulario de movimientos no inventa categorías y enlaza a esta página', () => {
    render(<TransactionModal onClose={() => {}} onSave={() => {}} categories={[]} />);

    expect(screen.queryByRole('option', { name: 'Alimentación' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear una' })).toHaveAttribute('href', '/categorias');
  });

  it.each([
    ['responde', () => Promise.resolve([])],
    ['falla', () => Promise.reject(new Error('Network error'))],
  ])('ignora los datos si la API %s después de salir de la página', async (_, answer) => {
    const pending = answer();
    getCategories.mockReturnValueOnce(pending);

    const { container, unmount } = render(<CategoriesPage />);
    unmount();
    await act(() => pending.catch(() => {}));

    expect(container).toBeEmptyDOMElement();
  });
});
