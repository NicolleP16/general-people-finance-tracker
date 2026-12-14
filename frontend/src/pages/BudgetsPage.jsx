import { useEffect, useState } from 'react';
import BudgetProgress from '../components/BudgetProgress';
import FormModal, { Field, FIELD_CLASS } from '../components/FormModal';
import PageLayout from '../components/PageLayout';
import RowActions from '../components/RowActions';
import { createBudget, deleteBudget, updateBudget } from '../services/budgetsService';
import { getBudgetStatus } from '../services/dashboardService';
import { getCategories } from '../services/transactionsService';
import { getApiError } from '../utils/api';
import { getCurrentMonthKey, getMonthLabel, getMonthOptions, parseMonthKey } from '../utils/months';

function BudgetModal({ budget, budgets, categories, monthKey, onEditExisting, onSaved, onClose }) {
  const [category, setCategory] = useState(budget?.category_id ?? '');
  const [amount, setAmount] = useState(budget?.limit ?? '');

  const existing = budget
    ? null
    : budgets.find((item) => String(item.category_id) === String(category));

  const handleSubmit = async () => {
    if (budget) {
      await updateBudget(budget.id, { amount_limit: amount });
    } else {
      await createBudget({ category, amount_limit: amount, ...parseMonthKey(monthKey) });
    }
    onSaved();
  };

  return (
    <FormModal
      title={budget ? 'Editar presupuesto' : 'Nuevo presupuesto'}
      canSave={Boolean(category) && Number(amount) > 0 && !existing}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <p className="text-xs text-muted-foreground">{getMonthLabel(monthKey)}</p>

      <Field label="Categoría de gasto" htmlFor="budget-category">
        <select
          id="budget-category"
          className={FIELD_CLASS}
          value={category}
          disabled={Boolean(budget)}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">Selecciona categoría</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>

      {existing && (
        <p className="text-xs text-foreground">
          Ya tienes un presupuesto para esta categoría.{' '}
          <button
            type="button"
            onClick={() => onEditExisting(existing)}
            className="font-bold text-primary-dark underline"
          >
            Editar el existente
          </button>
        </p>
      )}

      <Field label="Límite mensual ($)" htmlFor="budget-amount">
        <input
          id="budget-amount"
          type="number"
          step="0.01"
          min="0.01"
          className={FIELD_CLASS}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        {amount !== '' && Number(amount) <= 0 && (
          <p className="mt-1 text-[0.7rem] font-semibold text-expense">
            El presupuesto debe ser mayor que cero
          </p>
        )}
      </Field>
    </FormModal>
  );
}

export default function BudgetsPage() {
  const [monthKey, setMonthKey] = useState(getCurrentMonthKey);
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  // null: cerrado · {}: nuevo · { budget }: edición
  const [modal, setModal] = useState(null);

  useEffect(() => {
    let active = true;
    const { month, year } = parseMonthKey(monthKey);

    Promise.all([getBudgetStatus(month, year), getCategories()])
      .then(([nextBudgets, nextCategories]) => {
        if (!active) return;
        setBudgets(nextBudgets);
        setCategories(nextCategories.filter((category) => category.type === 'expense'));
        setError('');
      })
      .catch(() => {
        if (active) setError('No se pudieron cargar los presupuestos.');
      });

    return () => {
      active = false;
    };
  }, [monthKey, refreshKey]);

  const refresh = () => setRefreshKey((current) => current + 1);

  const handleDelete = async (budget) => {
    if (!window.confirm(`¿Eliminar el presupuesto de ${budget.name}?`)) return;
    try {
      await deleteBudget(budget.id);
      refresh();
    } catch (err) {
      setError(getApiError(err, 'No se pudo eliminar el presupuesto.'));
    }
  };

  return (
    <PageLayout
      title="Presupuestos"
      description="Define cuánto quieres gastar al mes en cada categoría."
      actionLabel="Nuevo presupuesto"
      onAction={() => setModal({})}
      refreshKey={refreshKey}
      headerControl={
        <select
          aria-label="Mes"
          value={monthKey}
          onChange={(event) => setMonthKey(event.target.value)}
          className="h-9 cursor-pointer rounded-[0.4rem] border border-border bg-card px-2.5 text-[0.78rem] font-medium text-foreground focus:outline-none"
        >
          {getMonthOptions(monthKey, 1).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      }
    >
      {error && (
        <p role="alert" className="mb-4 text-xs font-semibold text-expense">
          {error}
        </p>
      )}

      <section className="rounded-[0.45rem] border border-border bg-card p-5">
        {budgets.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            No hay presupuestos para este mes
          </p>
        ) : (
          <div className="space-y-6">
            {budgets.map((budget) => (
              <BudgetProgress
                key={budget.id}
                budget={budget}
                actions={
                  <RowActions
                    name={budget.name}
                    onEdit={() => setModal({ budget })}
                    onDelete={() => handleDelete(budget)}
                  />
                }
              />
            ))}
          </div>
        )}
      </section>

      {modal && (
        <BudgetModal
          key={modal.budget?.id ?? 'new'}
          budget={modal.budget}
          budgets={budgets}
          categories={categories}
          monthKey={monthKey}
          onEditExisting={(budget) => setModal({ budget })}
          onSaved={refresh}
          onClose={() => setModal(null)}
        />
      )}
    </PageLayout>
  );
}
