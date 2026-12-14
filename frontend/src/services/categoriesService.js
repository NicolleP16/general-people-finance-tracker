import api from '../api/axios';
import { parseId } from '../utils/api';

const BASE = '/finances/categories';

export const createCategory = (data) =>
  api.post(`${BASE}/`, data).then((response) => response.data);

export const updateCategory = async (id, data) => {
  const response = await api.patch(`${BASE}/${parseId(id, 'categoría')}/`, data);
  return response.data;
};

export const deleteCategory = async (id) => {
  await api.delete(`${BASE}/${parseId(id, 'categoría')}/`);
};
