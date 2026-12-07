import { useState } from 'react';
import { Sheet } from './UI';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';

/** Confirmación para cancelar una solicitud pendiente (Mis pedidos y Detalle). */
export function CancelOrderSheet({ order, onClose, onCancelled }: { order: any; onClose: () => void; onCancelled: (order: any) => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const cancel = async () => {
    setBusy(true);
    try {
      const result = await api(`/orders/${order.id}`, { method: 'DELETE' });
      toast(`Cancelaste el pedido N.° ${result.order.number}`);
      onCancelled(result.order);
    } catch (err: any) {
      toast(err.message || 'No pudimos cancelar el pedido. Inténtalo otra vez.', { kind: 'error' });
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="¿Cancelar esta solicitud?"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <button className="btn btn-s" onClick={onClose} disabled={busy}>
            No, mantenerla
          </button>
          <button className="btn btn-do" onClick={cancel} disabled={busy}>
            {busy ? 'Cancelando…' : 'Sí, cancelar solicitud'}
          </button>
        </>
      }
    >
      <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
        {order.business?.name || 'El negocio'} todavía no la respondió, así que puedes cancelarla sin problema. El
        negocio dejará de verla.
      </p>
    </Sheet>
  );
}
