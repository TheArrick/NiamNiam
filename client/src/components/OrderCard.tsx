import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { StatusTag } from './UI';
import {
  expiresIn,
  fd,
  itemsLine,
} from '../lib/format';

export function OrderCard({ order, seller = false, onCancel }: { order: any; seller?: boolean; onCancel?: () => void }) {
  const business = order.business || {};
  const unread = seller
    ? order.status === 'pendiente' && !order.seenBySeller
    : !order.seenByClient;
  const to = seller ? `/vendedor/pedidos/${order.id}` : `/pedidos/${order.id}`;
  const body = (
    <>
      <div className="between">
        <b>
          {seller
            ? `Pedido N.° ${order.number} · ${order.clientName}`
            : business.name}
        </b>
        {unread ? <span className="unread" aria-label="Nuevo" /> : null}
      </div>
      <span className="muted">
        {seller ? '' : `Pedido N.° ${order.number} · `}
        {itemsLine(order)}
      </span>
      <div className="between">
        <span className="meta">
          <Icon name="cal" />
          {seller ? 'Retiro: ' : ''}
          {fd(order.date)} · {order.time}
        </span>
        <StatusTag status={order.status} />
      </div>
      {order.status === 'pendiente' && order.expiresAt ? (
        <span className="meta" style={{ color: 'var(--info)' }}>
          <Icon name="clock" />
          {expiresIn(order)}
          {seller ? ' si no respondes' : ''}
        </span>
      ) : null}
    </>
  );
  // Pendiente del cliente: botón "Cancelar" a la vista, sin entrar al detalle.
  if (onCancel) {
    return (
      <div className="card order-card">
        <Link className="tap" to={to}>
          {body}
        </Link>
        <button type="button" className="btn btn-s btn-sm" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    );
  }
  return (
    <Link className="card tap" to={to}>
      {body}
    </Link>
  );
}
