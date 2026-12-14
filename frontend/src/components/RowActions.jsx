import { Edit2, Trash2 } from 'lucide-react';

export default function RowActions({ name, onEdit, onDelete }) {
  return (
    <span className="flex items-center">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Editar ${name}`}
        className="p-1 text-muted-foreground transition hover:text-primary-dark"
      >
        <Edit2 size={14} />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Eliminar ${name}`}
        className="p-1 text-muted-foreground transition hover:text-expense"
      >
        <Trash2 size={14} />
      </button>
    </span>
  );
}
