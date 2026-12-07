import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellButton, Header, TabBar } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { OrderCard } from '../../components/OrderCard';
import { Empty } from '../../components/UI';
import { activeStatus, todayIso } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';

const TABS = ['Pendientes', 'Por entregar', 'Historial'] as const;

export function SellerOrders() {
  const { data, loading, error, reload, retrying } = useFetch('/orders');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Pendientes');
  const orders = data?.orders || [];

  const filter = (order: any) => {
    if (tab === 'Pendientes') return order.status === 'pendiente';
    if (tab === 'Por entregar') {
      return order.status === 'aceptado' || order.status === 'listo';
    }
    return !activeStatus(order);
  };
  const count = (name: (typeof TABS)[number]) =>
    orders.filter((order: any) => {
      if (name === 'Pendientes') return order.status === 'pendiente';
      if (name === 'Por entregar') {
        return order.status === 'aceptado' || order.status === 'listo';
      }
      return !activeStatus(order);
    }).length;

  const list = orders
    .filter(filter)
    .sort((a: any, b: any) =>
      tab === 'Historial'
        ? `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)
        : `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)
    );

  const today = orders.filter(
    (order: any) =>
      order.date === todayIso() &&
      (order.status === 'aceptado' || order.status === 'listo')
  ).length;
  const business = orders[0]?.business || {};
  const unread = orders.some(
    (order: any) =>
      (!order.seenBySeller && order.status === 'pendiente') ||
      order.status === 'cancelado'
  );

  const emptyText: Record<string, [string, string]> = {
    Pendientes: [
      'No tienes solicitudes pendientes',
      'Respondiste todas las solicitudes. Te avisaremos cuando llegue una nueva.',
    ],
    'Por entregar': [
      'No tienes pedidos por entregar',
      'Cuando aceptes una solicitud, aparecerá aquí hasta que la marques como entregada.',
    ],
    Historial: ['Tu historial está vacío', 'Aquí verás los pedidos entregados, rechazados, cancelados y vencidos.'],
  };

  return (
    <div className="scr">
      <Header
        title={business.name || 'Pedidos recibidos'}
        back={false}
        right={<BellButton unread={unread} />}
      />
      <div className="tabs" role="tablist">
        {TABS.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={item === tab}
            className={item === tab ? 'on' : ''}
            key={item}
            onClick={() => setTab(item)}
          >
            {item}
            {item !== 'Historial' ? <span className="cnt"> {count(item)}</span> : null}
          </button>
        ))}
      </div>
      <div className="content">
        {tab === 'Pendientes' && today ? (
          <div className="alert alert-i" role="status">
            <Icon name="cal" />
            <div>
              <b>
                Hoy tienes {today} {today === 1 ? 'pedido' : 'pedidos'} por
                entregar
              </b>
              <button
                type="button"
                className="link"
                onClick={() => setTab('Por entregar')}
              >
                Ver pedidos de hoy
              </button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="stack">
            {[0, 1, 2].map((item) => (
              <div className="card stack" key={item}>
                <div className="sk" style={{ height: 16, width: '60%' }} />
                <div className="sk" style={{ height: 14, width: '80%' }} />
                <div className="sk" style={{ height: 14, width: '40%' }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <Empty
            icon="wifi"
            title="No pudimos cargar los pedidos"
            text={error.message || 'Revisa tu conexión e inténtalo otra vez.'}
            onRetry={reload}
            retrying={retrying}
          />
        ) : list.length ? (
          list.map((order: any) => (
            <OrderCard order={order} seller key={order.id} />
          ))
        ) : (
          <Empty
            icon="receipt"
            title={emptyText[tab][0]}
            text={emptyText[tab][1]}
          >
            {tab === 'Pendientes' && !orders.length ? (
              <Link className="btn btn-p" to="/vendedor/catalogo">
                Revisar mi catálogo
              </Link>
            ) : null}
          </Empty>
        )}

        {tab === 'Pendientes' && list.length ? (
          <p className="muted">
            Tienes 24 horas para responder cada solicitud. Las aceptadas se
            agregan a tu{' '}
            <Link className="link" to="/vendedor/calendario">
              Calendario
            </Link>
            .
          </p>
        ) : null}
      </div>
      <TabBar active="/vendedor" />
    </div>
  );
}
