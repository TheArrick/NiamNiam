import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ApiError, SESSION_EXPIRED, api, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(Boolean(getToken()));

  useEffect(() => {
    let alive = true;
    // Sin token es un visitante: puede tener un carrito armado desde el enlace
    // del catálogo, así que no lo borramos.
    if (!getToken()) {
      setBooting(false);
      return undefined;
    }
    api('/users/me')
      .then((data) => {
        if (alive) setUser(data.user);
      })
      .catch((err) => {
        // Solo un 401 significa sesión inválida; sin red o con el servidor
        // lento conservamos el token para no sacar al usuario.
        if (err instanceof ApiError && err.status === 401) {
          setToken(null);
          window.dispatchEvent(new Event('namnam:logout'));
        }
      })
      .finally(() => {
        if (alive) setBooting(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // lib/api.ts avisa cuando una llamada con token responde 401.
  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED, expire);
    return () => window.removeEventListener(SESSION_EXPIRED, expire);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api('/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    window.dispatchEvent(new Event('namnam:logout'));
  }, []);

  const refresh = useCallback(async () => {
    const data = await api('/users/me');
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, setUser, booting, login, register, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
