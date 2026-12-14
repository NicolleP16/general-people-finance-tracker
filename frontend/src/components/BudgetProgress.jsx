import { formatMoney, formatPercent, toAmount } from '../utils/format';

const BUDGET_STATUS = {
  ok: {
    bar: 'bg-positive',
    badge: 'bg-positive/15 text-positive',
    label: 'En orden',
  },
  warning: {
    bar: 'bg-highlight',
    badge: 'bg-highlight/20 text-accent-foreground',
    label: 'Estás cerca del límite',
  },
  exceeded: {
    bar: 'bg-expense',
    badge: 'bg-expense/10 text-expense',
    label: 'Presupuesto superado',
  },
};

/** Avance de un presupuesto: gastado / límite, barra y alerta según el estado (HU-06). */
export default function BudgetProgress({ budget, actions = null }) {
  const status = BUDGET_STATUS[budget.status] || BUDGET_STATUS.ok;
  const usedPercentage = toAmount(budget.used_pct);
  const barWidth = Math.min(Math.max(usedPercentage, 0), 100);

  return (
    <div data-testid="budget-row">
      <div className="flex items-end justify-between gap-3">
        <strong className="min-w-0 truncate text-[0.77rem] text-foreground">{budget.name}</strong>
        <span className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[0.7rem] font-bold text-foreground">
          <span>
            {formatMoney(budget.spent)}
            <small className="ml-1 font-normal text-muted-foreground">
              de {formatMoney(budget.limit)}
            </small>
          </span>
          {actions}
        </span>
      </div>
      <div className="mt-1.5 h-[0.4rem] overflow-hidden rounded-full bg-muted">
        <span
          className={`block h-full rounded-full ${status.bar}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-[0.65rem]">
        <span className={`rounded-full px-1.5 py-px font-bold ${status.badge}`}>
          {status.label}
        </span>
        <span className="font-medium text-muted-foreground">
          {formatPercent(usedPercentage)} utilizado
        </span>
      </div>
    </div>
  );
}
