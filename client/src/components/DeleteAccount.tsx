import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { Sheet } from './UI';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';

/** Botón para borrar la cuenta, con confirmación (DELETE /api/users/me). */
export function DeleteAccount() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const seller = user?.role === 'seller';

  const remove = async () => {
    setBusy(true);
    try {
      await api('/users/me', { method: 'DELETE' });
      logout();
      toast('Eliminaste tu cuenta.');
      navigate('/login', { replace: true });
    } catch (err: any) {
      toast(err.message || 'No pudimos eliminar tu cuenta.', { kind: 'error' });
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="btn btn-g" style={{ color: 'var(--error)' }} onClick={() => setOpen(true)}>
        <Icon name="trash" />
        Eliminar mi cuenta
      </button>
      {open ? (
        <Sheet
          title="¿Eliminar tu cuenta?"
          onClose={() => !busy && setOpen(false)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setOpen(false)} disabled={busy}>
                Volver
              </button>
              <button className={`btn btn-d ${busy ? 'loading' : ''}`} onClick={remove} aria-busy={busy}>
                Eliminar
              </button>
            </>
          }
        >
          <p className="muted" style={{ fontSize: 15, color: 'var(--texto)' }}>
            {seller
              ? 'Se borran tu cuenta, tu negocio y tu catálogo. Tus clientes ya no podrán encontrarte. No se puede deshacer.'
              : 'Se borran tu cuenta, tus direcciones y tus alergias. Los negocios conservan el registro de tus pedidos. No se puede deshacer.'}
          </p>
        </Sheet>
      ) : null}
    </>
  );
}
