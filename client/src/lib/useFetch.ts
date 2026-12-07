import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export function useFetch(path, deps = []) {
  const [state, setState] = useState({
    data: null,
    loading: Boolean(path),
    error: null,
  });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: null });
      return undefined;
    }
    let alive = true;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    api(path)
      .then((data) => {
        if (alive) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (alive) setState({ data: null, loading: false, error });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, nonce, ...deps]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  // Si falló por falta de señal, vuelve a cargar sola cuando regresa internet.
  useEffect(() => {
    if (!state.error) return undefined;
    window.addEventListener('online', reload);
    return () => window.removeEventListener('online', reload);
  }, [state.error, reload]);

  return { ...state, reload };
}
