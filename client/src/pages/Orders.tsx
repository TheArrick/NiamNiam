import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellButton, CartButton, Header, TabBar } from '../components/Chrome';
import { CancelOrderSheet } from '../components/CancelOrder';
import { OrderCard } from '../components/OrderCard';
import { Empty } from '../components/UI';
import { activeStatus } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const TABS = ['Todos', 'Pendientes', 'En curso', 'Terminados'] as const;

export function Orders() {
  const { data, loading, error, reload, retrying } = useFetch('/orders');
  const [cancelling, setCancelling] = useState<any>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Todos');
  const orders = data?.orders || [];

  const filtered = orders.filter((order: any) => {
    if (tab === 'Pendientes') return order.status === 'pendiente';
    if (tab === 'En curso') {
      return order.status === 'aceptado' || order.status === 'listo';
    }
    if (tab === 'Terminados') return !activeStatus(order);
    return true;
  });

  const sorted = filtered.slice().sort((a: any, b: any) => {
    const rank = activeStatus(a) ? 0 : 1;
    const other = activeStatus(b) ? 0 : 1;
    if (rank !== other) return rank - other;
    return rank === 0
      ? `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)
      : `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`);
  });

  const unread = orders.some(
    (order: any) =>
      !order.seenByClient &&
      ['aceptado', 'listo', 'entregado', 'rechazado', 'cancelado', 'vencido'].includes(
        order.status
      )
  );

  const emptyText: Record<string, [string, string]> = {
    Todos: [
      'Aún no hiciste pedidos',
      'Para tu primer pedido: elige un negocio, agrega productos al carrito y elige el día y la hora de retiro. Aquí podrás seguir su estado.',
    ],
    Pendientes: [
      'No tienes pedidos pendientes',
      'Aquí verás los pedidos que esperan la respuesta del negocio.',
    ],
    'En curso': [
      'No tienes pedidos en curso',
      'Cuando un negocio acepte tu pedido lo verás aquí hasta que lo recojas.',
    ],
    Terminados: [
      'Aún no tienes pedidos terminados',
      'Aquí verás los pedidos entregados, rechazados, cancelados o vencidos.',
    ],
  };

  return (
    <div className="scr">
      <Header
        title="Mis pedidos"
        big
        back={false}
        right={
          <>
            <BellButton unread={unread} />
            <CartButton />
          </>
        }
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
          </button>
        ))}
      </div>
      <div className="content">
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
            title="No pudimos cargar tus pedidos"
            text={error.message || 'Revisa tu conexión e inténtalo otra vez.'}
            onRetry={reload}
            retrying={retrying}
          />
        ) : sorted.length ? (
          sorted.map((order: any) => (
            <OrderCard
              order={order}
              key={order.id}
              onCancel={order.status === 'pendiente' ? () => setCancelling(order) : undefined}
            />
          ))
        ) : (
          <Empty
            icon="receipt"
            title={emptyText[tab][0]}
            text={emptyText[tab][1]}
          >
            {tab === 'Todos' ? (
              <Link className="btn btn-p" to="/">
                Explorar negocios
              </Link>
            ) : null}
          </Empty>
        )}
      </div>
      {cancelling ? (
        <CancelOrderSheet
          order={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={() => {
            setCancelling(null);
            reload();
          }}
        />
      ) : null}
      <TabBar active="/pedidos" />
    </div>
  );
}
