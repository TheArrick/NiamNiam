import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

export function useFetch(path, deps = []) {
  const [state, setState] = useState({
    data: null,
    loading: Boolean(path),
    error: null,
    retrying: false,
  });
  const [nonce, setNonce] = useState(0);
  // true cuando la carga la pidió reload() (botón Reintentar o vuelta de la red).
  const retryRef = useRef(false);

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: null, retrying: false });
      return undefined;
    }
    let alive = true;
    const retry = retryRef.current;
    retryRef.current = false;
    // Al reintentar tras un error dejamos la pantalla de error a la vista y
    // marcamos retrying, para que el botón diga "Reintentando…".
    setState((previous) =>
      retry && previous.error
        ? { ...previous, retrying: true }
        : { ...previous, loading: true, error: null, retrying: false }
    );
    api(path)
      .then((data) => {
        if (alive) setState({ data, loading: false, error: null, retrying: false });
      })
      .catch((error) => {
        if (alive) setState({ data: null, loading: false, error, retrying: false });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, nonce, ...deps]);

  const reload = useCallback(() => {
    retryRef.current = true;
    setNonce((n) => n + 1);
  }, []);

  // Si falló por falta de señal, vuelve a cargar sola cuando regresa internet.
  useEffect(() => {
    if (!state.error) return undefined;
    window.addEventListener('online', reload);
    return () => window.removeEventListener('online', reload);
  }, [state.error, reload]);

  return { ...state, reload };
}

/**
 * true si el error se puede resolver reintentando: sin red, servidor lento o
 * caído. Un 4xx (no existe, sin permiso) no cambia por volver a pedirlo.
 */
export function canRetry(error) {
  if (!error) return false;
  const status = Number(error.status) || 0;
  return !(status >= 400 && status < 500);
}
