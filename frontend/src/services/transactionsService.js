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

export const updateTransaction = async (id, data) => {
  const res = await api.patch(`/finances/transactions/${id}/`, data);
  return res.data;
};

export const deleteTransaction = async (id) => {
  await api.delete(`/finances/transactions/${id}/`);
};

export const getCategories = async () => {
  const res = await api.get('/finances/categories/');
  return res.data.results ? res.data.results : res.data;
};