import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { Alert, Empty, Sheet, StatusTag } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import {
  bs,
  fd,
  fdl,
  firstName,
  fwhen,
  total,
  waLink,
  waToBiz,
} from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { data, loading, error } = useFetch(`/orders/${id}`, [id]);
  const [order, setOrder] = useState<any>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!data?.order) return;
    setOrder(data.order);
    if (!data.order.seenByClient) {
      api(`/orders/${id}`, { method: 'PATCH', body: { seen: true } }).catch(() => {});
    }
  }, [data, id]);

  if (loading && !order) {
    return (
      <div className="scr">
        <Header title="Pedido" />
        <div className="content">
          <div className="sk" style={{ height: 22, width: '50%' }} />
          <div className="sk" style={{ height: 60 }} />
          <div className="sk" style={{ height: 120 }} />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="scr">
        <Header title="Pedido" />
        <div className="content">
          <Empty
            icon="receipt"
            title="No encontramos este pedido"
            text={error?.message || 'Puede que ya no esté disponible.'}
          >
            <Link className="btn btn-p" to="/pedidos">
              Ver mis pedidos
            </Link>
          </Empty>
        </div>
      </div>
    );
  }

  const business = order.business || {};
  const box = (() => {
    switch (order.status) {
      case 'pendiente':
        return (
          <Alert kind="i" title="Esperando respuesta">
            {business.name} tiene 24 horas para responder. Si no lo hace, la
            solicitud vence y te avisamos.
          </Alert>
        );
      case 'aceptado':
        return (
          <Alert kind="s" title={`${business.name} aceptó tu pedido`}>
            Te enviamos el resumen por WhatsApp al {user?.phone}. Por ahí
            coordinas el pago y cualquier detalle.
          </Alert>
        );
      case 'listo':
        return (
          <Alert kind="s" title="¡Tu pedido está listo!">
            {order.mode === 'local'
              ? `Recógelo ${fd(order.date).toLowerCase()} a las ${order.time} en ${
                  order.pickupLocation?.name || business.name
                } (${order.pickupLocation?.address || business.address}).`
              : `Coordina la entrega con ${business.name} por WhatsApp.`}
          </Alert>
        );
      case 'entregado':
        return (
          <Alert kind="n" title="Recogiste este pedido">
            ¡Gracias por pedir en {business.name}!
          </Alert>
        );
      case 'vencido':
        return (
          <Alert kind="n" title="La solicitud venció">
            {business.name} no respondió en 24 horas. No se te cobró nada;
            puedes pedirlo en otro negocio.
          </Alert>
        );
      case 'rechazado':
        return (
          <Alert kind="n" title="No pudieron aceptar tu pedido">
            Motivo: “{order.reason}”
            {order.sellerMessage ? (
              <>
                <br />
                Mensaje: “{order.sellerMessage}”
              </>
            ) : null}
          </Alert>
        );
      case 'cancelado':
        return (
          <Alert kind="n" title="Cancelaste esta solicitud">
            El negocio ya no recibirá este pedido.
          </Alert>
        );
      default:
        return null;
    }
  })();

  const timeline: any[] = [
    <div className="tl done" key="sent">
      <div className="b">
        <i />
      </div>
      <p>
        <b>Enviado</b>
        <br />
        {fwhen(order.createdAt)}
      </p>
    </div>,
  ];
  if (order.status === 'pendiente') {
    timeline.push(
      <div className="tl now" key="waiting">
        <div className="b">
          <i />
        </div>
        <p>
          <b>Esperando respuesta</b>
        </p>
      </div>
    );
  }
  if (['aceptado', 'listo', 'entregado'].includes(order.status)) {
    timeline.push(
      <div className="tl done" key="accepted">
        <div className="b">
          <i />
        </div>
        <p>
          <b>Aceptado</b>
          <br />
          {fwhen(order.acceptedAt)} · resumen enviado por WhatsApp
        </p>
      </div>
    );
  }
  if (order.status === 'aceptado') {
    timeline.push(
      <div className="tl now" key="preparing">
        <div className="b">
          <i />
        </div>
        <p>
          <b>En preparación</b>
          <br />
          Te avisamos cuando esté listo
        </p>
      </div>
    );
  }
  if (['listo', 'entregado'].includes(order.status)) {
    timeline.push(
      <div className="tl done" key="ready">
        <div className="b">
          <i />
        </div>
        <p>
          <b>Listo para recoger</b>
          {order.readyAt ? (
            <>
              <br />
              {fwhen(order.readyAt)}
            </>
          ) : null}
        </p>
      </div>
    );
  }
  if (['rechazado', 'cancelado', 'vencido'].includes(order.status)) {
    timeline.push(
      <div className="tl x" key="closed">
        <div className="b">
          <i />
        </div>
        <p>
          <b>
            {order.status === 'rechazado'
              ? 'Rechazado'
              : order.status === 'cancelado'
              ? 'Cancelado'
              : 'Venció sin respuesta'}
          </b>
        </p>
      </div>
    );
  } else {
    timeline.push(
      <div
        className={`tl ${
          order.status === 'entregado'
            ? 'done'
            : order.status === 'listo'
            ? 'now'
            : ''
        }`}
        key="pickup"
      >
        <div className="b">
          <i />
        </div>
        <p>
          <b>{order.status === 'entregado' ? 'Recogido' : 'Recoger'}</b>
          <br />
          {fdl(order.date)} · {order.time}
        </p>
      </div>
    );
  }

  const cancel = async () => {
    setCancelling(true);
    try {
      const result = await api(`/orders/${id}`, { method: 'DELETE' });
      setOrder(result.order);
      setConfirmCancel(false);
      toast(`Cancelaste el pedido N.° ${result.order.number}`);
    } catch (err: any) {
      toast(err.message || 'No pudimos cancelar el pedido.');
    } finally {
      setCancelling(false);
    }
  };

  const wa =
    order.status === 'aceptado' || order.status === 'listo'
      ? waLink(business.phone, waToBiz(order))
      : '';

  const footer = (() => {
    if (order.status === 'pendiente') {
      return (
        <button
          type="button"
          className="btn btn-do"
          onClick={() => setConfirmCancel(true)}
        >
          Cancelar solicitud
        </button>
      );
    }
    if (order.status === 'aceptado' || order.status === 'listo') {
      return (
        <a
          className="btn btn-p"
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="wa" />
          Escribir al negocio por WhatsApp
        </a>
      );
    }
    if (order.status === 'rechazado' || order.status === 'vencido') {
      return (
        <button
          type="button"
          className="btn btn-p"
          onClick={() =>
            navigate(
              `/buscar?q=${encodeURIComponent(order.items?.[0]?.name || '')}`
            )
          }
        >
          Buscar otro negocio
        </button>
      );
    }
    return (
      <Link className="btn btn-s" to="/">
        Volver al inicio
      </Link>
    );
  })();

  return (
    <div className="scr">
      <Header title={`Pedido N.° ${order.number}`} />
      <div className="content">
        <div className="between">
          <h2 className="h-sec">{business.name}</h2>
          <StatusTag status={order.status} />
        </div>
        {box}

        <div className="list">
          {(order.items || []).map((item: any, index: number) => (
            <div className="li" key={`${item.product}-${index}`}>
              <span className="grow">
                {item.qty} × {item.name}
                {item.size ? ` (${item.size})` : ''}
                {item.note ? (
                  <span className="muted" style={{ display: 'block' }}>
                    Nota: “{item.note}”
                  </span>
                ) : null}
              </span>
              <span className="num">{bs(item.qty * item.price)}</span>
            </div>
          ))}
          <div className="li">
            <b className="grow">Total</b>
            <b className="num">{bs(total(order))}</b>
          </div>
        </div>

        <div className="meta">
          <Icon name="cal" />
          {fdl(order.date)} · {order.time} ·{' '}
          {order.mode === 'local'
            ? 'Retiro en el local'
            : 'Envío a domicilio (se coordina por WhatsApp)'}
        </div>

        {order.mode === 'local' && order.pickupLocation ? (
          <div className="meta">
            <Icon name="pin" />
            {order.pickupLocation.name} · {order.pickupLocation.address}
          </div>
        ) : null}
        {order.mode === 'delivery' && order.deliveryAddress ? (
          <div className="meta">
            <Icon name="pin" />
            {order.deliveryAddress.name
              ? `${order.deliveryAddress.name}: `
              : ''}
            {order.deliveryAddress.address}
          </div>
        ) : null}

        <div className="stack">
          <h3 className="h-sec" style={{ fontSize: 16 }}>
            Estado
          </h3>
          <div className="timeline">{timeline}</div>
        </div>

        {order.status === 'aceptado' || order.status === 'listo' ? (
          <p className="hint">
            <Icon name="info" />
            <span>
              Un pedido aceptado ya no se puede cancelar desde la app. Si
              necesitas un cambio, escríbele al negocio.
            </span>
          </p>
        ) : null}
      </div>
      <div className="footer">{footer}</div>

      {confirmCancel ? (
        <Sheet
          title="¿Cancelar esta solicitud?"
          onClose={() => setConfirmCancel(false)}
          footer={
            <>
              <button
                className="btn btn-s"
                onClick={() => setConfirmCancel(false)}
              >
                No, mantenerla
              </button>
              <button
                className="btn btn-do"
                onClick={cancel}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelando…' : 'Sí, cancelar solicitud'}
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            {business.name} todavía no la respondió, así que puedes cancelarla
            sin problema. El negocio dejará de verla.
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
