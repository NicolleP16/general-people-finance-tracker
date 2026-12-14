import api from '../api/axios';

const cleanFilters = (filters = {}) =>
  Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

export const getTransactions = async (filters = {}) => {
  const res = await api.get('/finances/transactions/', { params: cleanFilters(filters) });
  return res.data.results ? res.data.results : res.data;
};

export const getSummary = async () => {
  const res = await api.get('/finances/transactions/summary/');
  return res.data;
};

export const createTransaction = async (data) => {
  const res = await api.post('/finances/transactions/', data);
  return res.data;
};

/**
 * Valida que el identificador de transacción sea un entero positivo para evitar path traversal.
 */
const parseTransactionId = (id) => {
  const normalized = String(id ?? '').trim();
  if (!/^\d+$/.test(normalized)) {
    throw new Error('ID de transacción inválido');
  }

  const numericId = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) {
    throw new Error('ID de transacción inválido');
  }

  return numericId;
};

export const updateTransaction = async (id, data) => {
  const safeId = parseTransactionId(id);
  const res = await api.patch(`/finances/transactions/${encodeURIComponent(safeId)}/`, data);
  return res.data;
};

export const deleteTransaction = async (id) => {
  const safeId = parseTransactionId(id);
  await api.delete(`/finances/transactions/${encodeURIComponent(safeId)}/`);
};

export const getCategories = async () => {
  const res = await api.get('/finances/categories/');
  return res.data.results ? res.data.results : res.data;
};