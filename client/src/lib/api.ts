const TOKEN_KEY = 'namnam.token';
/** Evento que se lanza cuando el servidor rechaza el token (sesión vencida). */
export const SESSION_EXPIRED = 'namnam:session-expired';
// URL del servidor en producción, por ejemplo https://namnam-api.onrender.com
// (sin /api al final; si se incluye, lo quitamos). En local queda vacío y se
// usa el proxy de Vite.
const API_BASE = (import.meta.env.VITE_API_URL || '')
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export class ApiError extends Error {
  status: any;
  code: any;

  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

// Copia de datos de este navegador. La app es un prototipo para pruebas de
// usabilidad: cada visitante trabaja en su propia copia de los datos de
// ejemplo (su pedido N.° 1042, su Dulce Hogar…), así varias personas pueden
// probar a la vez, como cliente o como vendedor, sin pisarse.
const SPACE_KEY = 'namnam.space';
const newSpaceId = () => {
  const random = crypto?.getRandomValues
    ? Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => (n % 36).toString(36)).join('')
    : Math.random().toString(36).slice(2, 14).padEnd(12, '0');
  return `v${random}`;
};
export const getSpace = () => {
  let space = localStorage.getItem(SPACE_KEY);
  if (!space || !/^v[a-z0-9]{8,32}$/.test(space)) {
    space = newSpaceId();
    localStorage.setItem(SPACE_KEY, space);
  }
  return space;
};

/**
 * Empieza con datos nuevos en este navegador (otra persona va a probar):
 * cierra la sesión, vacía el carrito y vuelve al ingreso con una copia limpia.
 */
export function startFreshSpace() {
  localStorage.setItem(SPACE_KEY, newSpaceId());
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('namnam.cart');
  window.location.replace(`${import.meta.env.BASE_URL.replace(/\/+$/, '')}/login`);
}

export async function api(
  path,
  { method = 'GET', body, auth = true }: any = {}
): Promise<any> {
  const token = getToken();
  // El servidor gratuito puede tardar en "despertar"; damos hasta 45 s.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        'X-Namnam-Space': getSpace(),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err: any) {
    if (!navigator.onLine) {
      throw new ApiError('Sin conexión a internet. Revisa tu wifi o datos e inténtalo otra vez.', 0, 'OFFLINE');
    }
    if (err?.name === 'AbortError') {
      throw new ApiError('El servidor tarda en responder. Inténtalo otra vez en unos segundos.', 0, 'TIMEOUT');
    }
    throw new ApiError('No pudimos conectar con el servidor. Inténtalo otra vez.', 0, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data: any = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    // Token vencido o inválido a mitad de uso: cerramos la sesión y avisamos a la
    // app para que lleve al usuario a /login. En el login un 401 significa
    // contraseña incorrecta, así que ahí no se aplica (va sin token).
    if (response.status === 401 && auth && token && !path.startsWith('/auth/login')) {
      setToken(null);
      window.dispatchEvent(new Event('namnam:logout'));
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    throw new ApiError(
      data.error || 'No pudimos completar la operación.',
      response.status,
      data.code
    );
  }
  return data;
}

export const get = (path) => api(path);
export const post = (path, body) => api(path, { method: 'POST', body });
export const patch = (path, body) => api(path, { method: 'PATCH', body });
export const put = (path, body) => api(path, { method: 'PUT', body });
export const del = (path) => api(path, { method: 'DELETE' });
