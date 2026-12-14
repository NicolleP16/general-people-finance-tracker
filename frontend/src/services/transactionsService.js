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