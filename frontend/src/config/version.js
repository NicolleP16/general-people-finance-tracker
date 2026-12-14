/**
 * Normaliza la versión de la aplicación para mostrarla en la UI (ej. "1.0.0" -> "v1.0.0").
 */
export const formatAppVersion = (rawVersion) => {
  const normalized = String(rawVersion || '').trim();
  if (!normalized) return 'v1.0.0';
  return normalized.startsWith('v') ? normalized : `v${normalized}`;
};

export const APP_VERSION = formatAppVersion(import.meta.env.VITE_APP_VERSION);
