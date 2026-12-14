const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const getMonthName = (monthIndex) => MONTH_NAMES[monthIndex];

const formatMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export const parseMonthKey = (monthKey) => {
  const [year, month] = monthKey.split('-').map(Number);
  return { year, month };
};

export const getMonthLabel = (monthKey) => {
  const { year, month } = parseMonthKey(monthKey);
  return `${getMonthName(month - 1)} ${year}`;
};

export const getCurrentMonthKey = () => formatMonthKey(new Date());

/** Últimos 36 meses, más `monthsAhead` meses futuros, del más reciente al más antiguo. */
export const getMonthOptions = (selectedMonth, monthsAhead = 0) => {
  const options = [];
  const today = new Date();

  for (let index = -monthsAhead; index < 36; index += 1) {
    const value = formatMonthKey(new Date(today.getFullYear(), today.getMonth() - index, 1));
    options.push({ value, label: getMonthLabel(value) });
  }

  if (selectedMonth && !options.some((option) => option.value === selectedMonth)) {
    options.push({ value: selectedMonth, label: getMonthLabel(selectedMonth) });
    options.sort((a, b) => b.value.localeCompare(a.value));
  }

  return options;
};

/** Primer y último día del mes, en el formato que espera la API. */
export const getMonthRange = (monthKey) => {
  const { year, month } = parseMonthKey(monthKey);
  const lastDay = new Date(year, month, 0).getDate();
  return { start_date: `${monthKey}-01`, end_date: `${monthKey}-${lastDay}` };
};
