import api from '../api/axios';
import { parseId } from '../utils/api';
import { getBudgetStatus } from './dashboardService';

const BASE = '/finances/budgets';

export const createBudget = (data) =>
  api.post(`${BASE}/`, data).then((response) => response.data);

export const updateBudget = async (id, data) => {
  const response = await api.patch(`${BASE}/${parseId(id, 'presupuesto')}/`, data);
  return response.data;
};

export const deleteBudget = async (id) => {
  await api.delete(`${BASE}/${parseId(id, 'presupuesto')}/`);
};

/** Número de categorías que superaron su presupuesto en el mes actual. */
export const getExceededBudgetsCount = async () => {
  const today = new Date();
  const budgets = await getBudgetStatus(today.getMonth() + 1, today.getFullYear());
  return budgets.filter((budget) => budget.status === 'exceeded').length;
};
