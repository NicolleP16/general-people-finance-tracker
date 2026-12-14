import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MonthlyFlowChart from '../components/MonthlyFlowChart';

describe('MonthlyFlowChart', () => {
  it('avisa cuando no hay datos', () => {
    render(<MonthlyFlowChart />);

    expect(screen.getByText('Sin datos de flujo para este período.')).toBeInTheDocument();
    expect(screen.queryByText(/este mes/)).not.toBeInTheDocument();
  });

  it.each([
    [0, '$ 1'],
    [70, '$ 100'],
    [100, '$ 100'],
    [150, '$ 200'],
    [450, '$ 500'],
  ])('ajusta la escala a un máximo de %i', (incomes, top) => {
    const { container } = render(
      <MonthlyFlowChart series={[{ month: '2026-10', incomes, expenses: 0 }]} />
    );

    const labels = [...container.querySelectorAll('text[text-anchor="end"]')].map((label) =>
      label.textContent.replace(/\u00A0/g, ' ')
    );
    expect(labels.at(-1)).toBe(top);
  });

  it('trata como cero los montos que no son números y conserva un mes desconocido', () => {
    render(
      <MonthlyFlowChart
        series={[
          { incomes: 'abc', expenses: null },
          { month: 'total', incomes: 10, expenses: 5 },
        ]}
        periodBalance="abc"
        balanceChangePct={-12}
      />
    );

    expect(screen.getByText('total')).toBeInTheDocument();
    expect(screen.getByText('Balance del período').nextSibling).toHaveTextContent('$ 0');
    expect(screen.getByText('12.0% este mes')).toHaveClass('text-expense');
  });
});
