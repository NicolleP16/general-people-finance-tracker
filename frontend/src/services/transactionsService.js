import api from '../api/axios';
import { parseId } from '../utils/api';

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

/** Descarga en CSV las transacciones que cumplen los filtros. */
export const exportTransactions = async (filters = {}) => {
  const res = await api.get('/finances/transactions/export/', {
    params: cleanFilters(filters),
    responseType: 'blob',
  });
  const filename = /filename="([^"]+)"/.exec(res.headers?.['content-disposition'] ?? '')?.[1];
  return { blob: res.data, filename: filename ?? 'movimientos.csv' };
};

export const updateTransaction = async (id, data) => {
  const safeId = parseId(id, 'transacción');
  const res = await api.patch(`/finances/transactions/${safeId}/`, data);
  return res.data;
};

export const deleteTransaction = async (id) => {
  const safeId = parseId(id, 'transacción');
  await api.delete(`/finances/transactions/${safeId}/`);
};

export const getCategories = async () => {
  const res = await api.get('/finances/categories/');
  return res.data.results ? res.data.results : res.data;
};