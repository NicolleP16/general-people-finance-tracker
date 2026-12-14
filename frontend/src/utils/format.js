const moneyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 1,
});

export const toAmount = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const formatMoney = (value) =>
  moneyFormatter.format(toAmount(value)).replace(/\u00A0/g, ' ');

export const formatPercent = (value) => `${percentFormatter.format(toAmount(value))}%`;
