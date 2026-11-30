const RAW_API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// Soporta VITE_API_URL tanto como http://localhost:3001 como http://localhost:3001/api (Diapositiva 18)
const API_ORIGIN = RAW_API_URL.replace(/\/api$/, '');

// El API se usa cuando VITE_API_URL está definido en .env (nunca durante los tests).
export function apiEnabled() {
  return import.meta.env.MODE !== 'test' && import.meta.env.VITE_USE_API !== 'false' && Boolean(API_ORIGIN);
}

export function apiUrl() {
  return API_ORIGIN;
}

// Desempaqueta automáticamente el formato { success, message, data, errors } (Diapositivas 35, 36 y 48)
export function unwrapApiPayload(body) {
  if (body && typeof body === 'object' && !Array.isArray(body) && 'success' in body && 'data' in body) {
    return body.data;
  }
  return body;
}

// Devuelve null si el API no está habilitado o no responde, para que la app use sus datos locales.
export async function api(path, options = {}) {
  if (!apiEnabled()) return null;
  const token = localStorage.getItem('enbu_token');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  let response;
  try {
    response = await fetch(`${API_ORIGIN}${cleanPath}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    return null;
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body?.success === false) {
    const firstErr = Array.isArray(body?.errors) && body.errors.length ? body.errors[0] : null;
    const error = new Error(firstErr || body?.message || body?.error || 'Error del servidor');
    error.status = response.status;
    error.errors = body?.errors || null;
    throw error;
  }
  return unwrapApiPayload(body);
}
