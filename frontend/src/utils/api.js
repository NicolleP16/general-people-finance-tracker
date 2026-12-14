/**
 * Valida que un identificador sea un entero positivo para evitar path traversal.
 */
export const parseId = (id, label) => {
  const normalized = String(id ?? '').trim();
  const numericId = /^\d+$/.test(normalized) ? Number.parseInt(normalized, 10) : 0;

  if (!Number.isSafeInteger(numericId) || numericId <= 0) {
    throw new Error(`ID de ${label} inválido`);
  }

  return numericId;
};

/** Primer mensaje de error que devuelve la API, o `fallback` si no trae ninguno. */
export const getApiError = (error, fallback) => {
  const data = error?.response?.data;
  if (!data || typeof data !== 'object') return fallback;

  const message = Object.values(data).flat()[0];
  return typeof message === 'string' ? message : fallback;
};
