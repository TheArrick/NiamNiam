import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { Empty, StatusTag } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { fd, fwhen, itemsLine } from '../lib/format';
import { useNotifications } from '../lib/notifications';

export function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const seller = user?.role === 'seller';
  const { orders, setOrders, notifications } = useNotifications('/orders');

  useEffect(() => {
    const unread = notifications.filter((item) => item.unread);
    if (!unread.length) return;
    unread.forEach((item) => {
      api(`/orders/${item.order.id}`, { method: 'PATCH', body: { seen: true } }).catch(() => {});
    });
    const ids = new Set(unread.map((item) => item.order.id));
    setOrders((previous: any[]) =>
      previous.map((order) =>
        ids.has(order.id)
          ? {
              ...order,
              [seller ? 'seenBySeller' : 'seenByClient']: true,
            }
          : order
      )
    );
  }, [notifications, seller, setOrders]);

  const search = (name: string) =>
    navigate(`/buscar?q=${encodeURIComponent(name)}`);

  const content = (item: any) => {
    const order = item.order;
    const business = order.business || {};
    const first = String(order.clientName || '').split(' ')[0];
    if (seller) {
      if (item.kind === 'cancelado') {
        return {
          title: `Pedido N.° ${order.number} cancelado`,
          text: `${order.clientName} canceló su pedido. Los productos volvieron a tu stock.`,
          label: 'Ver pedido',
          to: `/vendedor/pedidos/${order.id}`,
        };
      }
      return {
        title: `Nuevo pedido N.° ${order.number} · ${first}`,
        text: `${itemsLine(order)} · Retiro: ${fd(order.date)} ${order.time}`,
        label: 'Revisar pedido',
        to: `/vendedor/pedidos/${order.id}`,
      };
    }
    switch (item.kind) {
      case 'aceptado':
        return {
          title: `Pedido N.° ${order.number} · ${business.name}`,
          text: 'Tu pedido fue aceptado. Te enviamos el resumen por WhatsApp para coordinar el pago.',
          label: 'Ver pedido',
          to: `/pedidos/${order.id}`,
        };
      case 'listo':
        return {
          title: `Pedido N.° ${order.number} · ${business.name}`,
          text: `¡Tu pedido está listo! Puedes recogerlo ${fd(
            order.date
          ).toLowerCase()} a las ${order.time}.`,
          label: 'Ver pedido',
          to: `/pedidos/${order.id}`,
        };
      case 'entregado':
        return {
          title: `Pedido N.° ${order.number} · ${business.name}`,
          text: `Recogiste tu pedido. ¡Gracias por pedir en ${business.name}!`,
          label: 'Ver pedido',
          to: `/pedidos/${order.id}`,
        };
      case 'vencido':
        return {
          title: `Pedido N.° ${order.number} · ${business.name}`,
          text: `${business.name} no respondió a tiempo y tu solicitud venció. Puedes pedirlo en otro negocio.`,
          label: 'Buscar otro negocio',
          to: `/buscar?q=${encodeURIComponent(
            order.items?.[0]?.name || ''
          )}`,
        };
      case 'cancelado':
        return {
          title: `Pedido N.° ${order.number} cancelado`,
          text: 'Cancelaste esta solicitud. El negocio ya no la recibirá.',
          label: 'Ver pedido',
          to: `/pedidos/${order.id}`,
        };
      case 'rechazado':
      default:
        return {
          title: `Pedido N.° ${order.number} · ${business.name}`,
          text: `No pudieron aceptar tu pedido. Motivo: “${order.reason}”.`,
          label: 'Buscar otro negocio',
          to: `/buscar?q=${encodeURIComponent(
            order.items?.[0]?.name || ''
          )}`,
        };
    }
  };

  return (
    <div className="scr">
      <Header title="Notificaciones" />
      <div className="content">
        {notifications.length ? (
          notifications.map((item: any) => {
            const info = content(item);
            return (
              <div
                className="card stack"
                key={`${item.order.id}-${item.kind}`}
                style={{
                  gap: 6,
                  ...(item.unread ? { borderColor: 'var(--canela)' } : {}),
                }}
              >
                <div className="between">
                  <b>{info.title}</b>
                  <StatusTag status={item.order.status} />
                </div>
                <p className="muted" style={{ color: 'var(--texto)' }}>
                  {info.text}
                </p>
                <div className="between">
                  <span className="muted" style={{ fontSize: 13 }}>
                    {fwhen(item.order.updatedAt || item.order.createdAt)}
                  </span>
                  <Link className="link" to={info.to}>
                    {info.label}
                  </Link>
                </div>
              </div>
            );
          })
        ) : (
          <Empty
            icon="bell"
            title="No tienes notificaciones"
            text={
              seller
                ? 'Aquí te avisaremos cuando llegue un pedido nuevo.'
                : 'Aquí te avisaremos cuando un negocio responda tu pedido.'
            }
          >
            {!seller ? (
              <button className="btn btn-s" onClick={() => search('Tortas')}>
                Explorar negocios
              </button>
            ) : null}
          </Empty>
        )}
      </div>
    </div>
  );
}
