import { useState } from 'react';
import { X } from 'lucide-react';
import { getApiError } from '../utils/api';

export const FIELD_CLASS =
  'w-full rounded-[0.4rem] border border-border bg-background px-3.5 py-2.5 text-sm font-medium text-foreground focus:border-primary-dark focus:outline-none disabled:opacity-60';

export function Field({ label, htmlFor, children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-[0.7rem] font-semibold text-muted-foreground"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

/** Modal con formulario: se cierra si `onSubmit` termina bien y muestra el error si falla. */
export default function FormModal({ title, canSave, onSubmit, onClose, children }) {
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      await onSubmit();
      onClose();
    } catch (err) {
      setError(getApiError(err, 'No se pudo guardar. Inténtalo de nuevo.'));
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-label={title}
        className="w-full max-w-sm rounded-[0.45rem] border border-border bg-card p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-heading">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-primary-dark"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {children}
          {error && (
            <p role="alert" className="text-xs font-semibold text-expense">
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSave || isSaving}
              className="rounded-[0.4rem] bg-primary-dark px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-heading disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
