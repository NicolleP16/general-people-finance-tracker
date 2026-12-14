import { useEffect, useState } from 'react';
import FormModal, { Field, FIELD_CLASS } from '../components/FormModal';
import PageLayout from '../components/PageLayout';
import RowActions from '../components/RowActions';
import { createCategory, deleteCategory, updateCategory } from '../services/categoriesService';
import { getCategories } from '../services/transactionsService';
import { getApiError } from '../utils/api';

const GROUPS = [
  { type: 'expense', title: 'Gastos' },
  { type: 'income', title: 'Ingresos' },
];

function CategoryModal({ category, onSaved, onClose }) {
  const [form, setForm] = useState({
    name: category?.name ?? '',
    type: category?.type ?? 'expense',
    color: category?.color ?? '#3F6B3A',
  });

  const setField = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const handleSubmit = async () => {
    if (category) {
      await updateCategory(category.id, { name: form.name, color: form.color });
    } else {
      await createCategory(form);
    }
    onSaved();
  };

  return (
    <FormModal
      title={category ? 'Editar categoría' : 'Nueva categoría'}
      canSave={form.name.trim() !== ''}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Field label="Nombre" htmlFor="category-name">
        <input
          id="category-name"
          type="text"
          maxLength={100}
          placeholder="Ej: Mascotas"
          className={FIELD_CLASS}
          value={form.name}
          onChange={setField('name')}
        />
      </Field>

      <Field label="Tipo" htmlFor="category-type">
        <select
          id="category-type"
          className={FIELD_CLASS}
          value={form.type}
          disabled={Boolean(category)}
          onChange={setField('type')}
        >
          <option value="expense">Gasto</option>
          <option value="income">Ingreso</option>
        </select>
      </Field>

      <Field label="Color" htmlFor="category-color">
        <input
          id="category-color"
          type="color"
          className="h-10 w-full cursor-pointer rounded-[0.4rem] border border-border bg-background p-1"
          value={form.color}
          onChange={setField('color')}
        />
      </Field>
    </FormModal>
  );
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  // null: cerrado · {}: nueva · { category }: edición
  const [modal, setModal] = useState(null);

  useEffect(() => {
    let active = true;

    getCategories()
      .then((data) => {
        if (!active) return;
        setCategories(data);
        setError('');
      })
      .catch(() => {
        if (active) setError('No se pudieron cargar las categorías.');
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const refresh = () => setRefreshKey((current) => current + 1);

  const handleDelete = async (category) => {
    if (!window.confirm(`¿Eliminar la categoría ${category.name}?`)) return;
    try {
      await deleteCategory(category.id);
      refresh();
    } catch (err) {
      setError(getApiError(err, 'No se pudo eliminar la categoría.'));
    }
  };

  return (
    <PageLayout
      title="Categorías"
      description="Crea y organiza las categorías con las que clasificas tus movimientos."
      actionLabel="Nueva categoría"
      onAction={() => setModal({})}
    >
      {error && (
        <p role="alert" className="mb-4 text-xs font-semibold text-expense">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {GROUPS.map(({ type, title }) => {
          const items = categories.filter((category) => category.type === type);

          return (
            <section
              key={type}
              aria-label={title}
              className="rounded-[0.45rem] border border-border bg-card p-5"
            >
              <h2 className="mb-3 font-display text-base font-bold text-heading">{title}</h2>
              {items.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Aún no tienes categorías de este tipo
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {items.map((category) => (
                    <li key={category.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-2.5 text-sm">
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: category.color }}
                        />
                        <span className="truncate">{category.name}</span>
                      </span>
                      <RowActions
                        name={category.name}
                        onEdit={() => setModal({ category })}
                        onDelete={() => handleDelete(category)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {modal && (
        <CategoryModal
          category={modal.category}
          onSaved={refresh}
          onClose={() => setModal(null)}
        />
      )}
    </PageLayout>
  );
}
