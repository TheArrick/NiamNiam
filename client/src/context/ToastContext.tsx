import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';

const ToastContext = createContext(null);
let nextId = 1;

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setItems((list) => list.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (message, options: any = {}) => {
      const id = nextId;
      nextId += 1;
      setItems((list) => [...list, { id, message, action: options.action, kind: options.kind }]);
      const timeout = options.timeout ?? (options.action ? 5000 : 3000);
      const timer = setTimeout(() => dismiss(id), timeout);
      timers.current.set(id, timer);
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({ toast, items, dismiss }),
    [toast, items, dismiss]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function ToastViewport() {
  const context = useContext(ToastContext);
  if (!context) return null;
  const { items, dismiss } = context;
  return (
    <div className="toasts" aria-live="polite">
      {items.map((item) => (
        <div className={`toast ${item.kind === 'error' ? 'toast-err' : ''}`} key={item.id} role={item.kind === 'error' ? 'alert' : 'status'}>
          <Icon name={item.kind === 'error' ? 'alert' : 'check'} />
          <span className="grow">{item.message}</span>
          {item.action ? (
            <button
              type="button"
              onClick={() => {
                item.action.fn();
                dismiss(item.id);
              }}
            >
              {item.action.label}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast debe usarse dentro de ToastProvider');
  return context;
}
