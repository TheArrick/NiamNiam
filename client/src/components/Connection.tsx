import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { useToast } from '../context/ToastContext';

/**
 * Avisa cuando se pierde internet (franja arriba de la app) y cuando vuelve
 * (aviso breve). Las pantallas con error de carga se recargan solas al volver
 * (ver useFetch).
 */
export function ConnectionBanner() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const { toast } = useToast();
  const wasOffline = useRef(!navigator.onLine);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      if (wasOffline.current) toast('Conexión restablecida. Actualizamos la información.');
      wasOffline.current = false;
    };
    const goOffline = () => {
      setOnline(false);
      wasOffline.current = true;
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [toast]);

  if (online) return null;
  return (
    <div className="offline" role="status" aria-live="polite">
      <Icon name="wifi" />
      <span>Sin conexión. Revisa tu wifi o datos; lo que envíes no se guardará hasta que vuelva.</span>
    </div>
  );
}
