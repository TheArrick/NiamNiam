import { Link, useParams } from 'react-router-dom';
import { CheckMark } from '../components/Chrome';
import { Empty, StatusTag } from '../components/UI';
import { fd } from '../lib/format';
import { canRetry, useFetch } from '../lib/useFetch';

export function OrderSent() {
  const { id } = useParams();
  const { data, loading, error, reload, retrying } = useFetch(`/orders/${id}`, [id]);
  const order = data?.order;

  if (loading) {
    return (
      <div className="scr">
        <div className="content" style={{ justifyContent: 'center' }}>
          <div className="sk" style={{ height: 96, width: 96, borderRadius: '50%' }} />
          <div className="sk" style={{ height: 26, width: '60%' }} />
          <div className="sk" style={{ height: 16, width: '85%' }} />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="scr">
        <div className="content">
          <Empty
            icon={canRetry(error) ? 'wifi' : 'receipt'}
            title={canRetry(error) ? 'No pudimos cargar el pedido' : 'No encontramos el pedido'}
            text={error?.message || 'Puede que ya no esté disponible.'}
            onRetry={canRetry(error) ? reload : undefined}
            retrying={retrying}
          >
            <Link className="btn btn-p" to="/pedidos">
              Ver mis pedidos
            </Link>
          </Empty>
        </div>
      </div>
    );
  }

  return (
    <div className="scr">
      <div className="content">
        <div className="success">
          <CheckMark />
          <h1 className="h-tit" style={{ fontSize: 26 }}>
            ¡Pedido enviado!
          </h1>
          <p className="muted" style={{ fontSize: 15 }}>
            {order.business?.name} revisará tu pedido. Te avisaremos cuando lo
            acepte o lo rechace. Si no responde en 24 horas, la solicitud vence
            y podrás pedir en otro negocio.
          </p>
          <StatusTag status={order.status} />
          <p className="muted">
            Pedido N.° {order.number} · {fd(order.date)} · {order.time}
          </p>
        </div>
      </div>
      <div className="footer col">
        <Link className="btn btn-p" to="/pedidos">
          Ver mis pedidos
        </Link>
        <Link className="btn btn-s" to="/">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
