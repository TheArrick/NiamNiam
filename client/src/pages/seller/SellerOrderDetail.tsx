import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Header } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Alert, Empty, Sheet, StatusTag } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { MOTIVOS } from '../../lib/constants';
import {
  bs,
  expiresIn,
  fdl,
  firstName,
  fwhen,
  total,
  waLink,
  waReady,
  waSummary,
} from '../../lib/format';
import { canRetry, useFetch } from '../../lib/useFetch';

export function SellerOrderDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const { data, loading, error, reload, retrying } = useFetch(`/orders/${id}`, [id]);
  const [order, setOrder] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [reasonError, setReasonError] = useState('');
  // Cambio de estado esperando confirmación: listo o entregado.
  const [confirming, setConfirming] = useState<null | 'ready' | 'delivered'>(null);

  useEffect(() => {
    if (!data?.order) return;
    setOrder(data.order);
    if (!data.order.seenBySeller) {
      api(`/orders/${id}`, { method: 'PATCH', body: { seen: true } }).catch(() => {});
    }
  }, [data, id]);

  if (loading && !order) {
    return (
      <div className="scr">
        <Header title="Pedido" />
        <div className="content">
          <div className="sk" style={{ height: 22, width: '50%' }} />
          <div className="sk" style={{ height: 80 }} />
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
            icon={canRetry(error) ? 'wifi' : 'receipt'}
            title={canRetry(error) ? 'No pudimos cargar este pedido' : 'No encontramos este pedido'}
            text={error?.message || 'Puede que ya no esté disponible.'}
            onRetry={canRetry(error) ? reload : undefined}
            retrying={retrying}
          >
            <Link className="btn btn-p" to="/vendedor">
              Volver a pedidos
            </Link>
          </Empty>
        </div>
      </div>
    );
  }

  const client = order.clientName || order.client?.name || '';
  const phone = order.clientPhone || order.client?.phone || '';
  const first = firstName(client);

  const act = async (action: string, body?: any) => {
    setBusy(true);
    try {
      const status = { accept: 'aceptado', reject: 'rechazado', ready: 'listo', delivered: 'entregado' }[action];
      const result = await api(`/orders/${id}`, {
        method: 'PATCH',
        body: { ...body, status },
      });
      setOrder(result.order);
      if (action === 'accept') {
        toast(`Aceptaste el pedido N.° ${result.order.number}`);
      } else if (action === 'ready') {
        toast(`Le avisamos a ${first} que su pedido está listo`);
      } else if (action === 'delivered') {
        toast(`Entregaste el pedido N.° ${result.order.number}`);
      } else if (action === 'reject') {
        toast(`Rechazaste el pedido N.° ${result.order.number}`);
      }
      return true;
    } catch (err: any) {
      toast(err.message || 'No pudimos actualizar el pedido.', { kind: 'error' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!reason) {
      setReasonError(`Elige un motivo para que ${first} sepa por qué.`);
      return;
    }
    const ok = await act('reject', { reason, message: message.trim() });
    if (ok) {
      setRejecting(false);
      setReason('');
      setMessage('');
    }
  };

  const alert = (() => {
    if (order.status === 'pendiente') {
      return (
        <Alert kind="i" title={expiresIn(order) || 'Esperando tu respuesta'}>
          Si no respondes, la solicitud vence y se libera el stock.
        </Alert>
      );
    }
    if (order.status === 'rechazado') {
      return (
        <Alert kind="n" title="Rechazaste este pedido">
          Motivo: “{order.reason}”
          {order.sellerMessage ? (
            <>
              <br />
              Mensaje: “{order.sellerMessage}”
            </>
          ) : null}
        </Alert>
      );
    }
    if (order.status === 'cancelado') {
      return (
        <Alert kind="n" title="El cliente canceló esta solicitud">
          Los productos volvieron a tu stock.
        </Alert>
      );
    }
    if (order.status === 'vencido') {
      return (
        <Alert kind="n" title="Esta solicitud venció">
          No respondiste en 24 horas y el cliente fue avisado.
        </Alert>
      );
    }
    if (order.status === 'listo') {
      return (
        <Alert kind="s" title={`Le avisamos a ${first} que su pedido está listo`}>
          Cuando lo recoja, márcalo como entregado.
        </Alert>
      );
    }
    if (order.status === 'aceptado') {
      return (
        <Alert kind="s" title="Pedido aceptado">
          Coordina el pago con {first} por WhatsApp. Cuando esté listo, márcalo
          en la app para avisarle.
        </Alert>
      );
    }
    if (order.status === 'entregado') {
      return (
        <Alert kind="n" title="Pedido entregado">
          ¡Gracias por tu trabajo! El pedido quedó en tu historial.
        </Alert>
      );
    }
    return null;
  })();

  return (
    <div className="scr">
      <Header title={`Pedido N.° ${order.number}`} />
      <div className="content">
        <div className="between">
          <div>
            <h2 className="h-sec">{client}</h2>
            <p className="muted">Recibido {fwhen(order.createdAt).toLowerCase()}</p>
          </div>
          <StatusTag status={order.status} />
        </div>
        {alert}

        <div className="soft stack">
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name="cal" />
            Retiro: <b>{fdl(order.date)} · {order.time}</b>
          </div>
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name={order.mode === 'local' ? 'store' : 'pin'} />
            {order.mode === 'local'
              ? `Retiro en ${order.pickupLocation?.name || 'el local'}`
              : 'Envío a domicilio'}
          </div>
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name="wa" />
            WhatsApp: {phone}
          </div>
          {order.mode === 'delivery' && order.deliveryAddress ? (
            <div className="meta" style={{ color: 'var(--texto)' }}>
              <Icon name="pin" />
              {order.deliveryAddress.name
                ? `${order.deliveryAddress.name}: `
                : ''}
              {order.deliveryAddress.address}
              {order.deliveryAddress.reference
                ? ` · Ref.: ${order.deliveryAddress.reference}`
                : ''}
            </div>
          ) : null}
        </div>

        <div className="list">
          {(order.items || []).map((item: any, index: number) => (
            <div
              className="li"
              style={{ alignItems: 'flex-start' }}
              key={`${item.product}-${index}`}
            >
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

        {order.status === 'pendiente' ? (
          <div className="stack">
            <h3 className="h-sec" style={{ fontSize: 16 }}>
              Ese día
            </h3>
            <div className="meta" style={{ color: 'var(--texto)' }}>
              <Icon name="cal" />
              <span>
                Tienes este pedido para {fdl(order.date)} a las {order.time}.{' '}
                <Link
                  className="link"
                  to={`/vendedor/calendario?date=${order.date}`}
                >
                  Ver calendario
                </Link>
              </span>
            </div>
          </div>
        ) : null}

        {order.status === 'pendiente' ? (
          <p className="hint">
            <Icon name="wa" />
            <span>
              Al aceptar, le llega a {first} el resumen del pedido por WhatsApp
              para coordinar el pago.
            </span>
          </p>
        ) : null}
      </div>

      {order.status === 'pendiente' ? (
        <div className="footer col">
          <button
            type="button"
            className="btn btn-p"
            onClick={() => act('accept')}
            disabled={busy}
          >
            <Icon name="check" />
            {busy ? 'Aceptando…' : 'Aceptar pedido'}
          </button>
          <button
            type="button"
            className="btn btn-do"
            onClick={() => setRejecting(true)}
            disabled={busy}
          >
            Rechazar pedido
          </button>
        </div>
      ) : order.status === 'aceptado' ? (
        <div className="footer col">
          <button
            type="button"
            className="btn btn-p"
            onClick={() => setConfirming('ready')}
            disabled={busy}
          >
            <Icon name="check" />
            {busy ? 'Guardando…' : 'Marcar como listo'}
          </button>
          <a
            className="btn btn-s"
            href={waLink(phone, waSummary(order))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="wa" />
            Escribir a {first} por WhatsApp
          </a>
        </div>
      ) : order.status === 'listo' ? (
        <div className="footer col">
          <button
            type="button"
            className="btn btn-p"
            onClick={() => setConfirming('delivered')}
            disabled={busy}
          >
            <Icon name="check" />
            {busy ? 'Guardando…' : 'Marcar como entregado'}
          </button>
          <a
            className="btn btn-s"
            href={waLink(phone, waReady(order))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="wa" />
            Escribir a {first} por WhatsApp
          </a>
        </div>
      ) : (
        <div className="footer">
          <Link className="btn btn-s" to="/vendedor">
            Volver a pedidos
          </Link>
        </div>
      )}

      {confirming ? (
        <Sheet
          title={
            confirming === 'ready'
              ? `¿Marcar el pedido N.° ${order.number} como listo?`
              : `¿Marcar el pedido N.° ${order.number} como entregado?`
          }
          onClose={() => {
            if (!busy) setConfirming(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-s"
                onClick={() => setConfirming(null)}
                disabled={busy}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-p"
                disabled={busy}
                onClick={async () => {
                  const ok = await act(confirming);
                  if (ok) setConfirming(null);
                }}
              >
                {busy
                  ? 'Guardando…'
                  : confirming === 'ready'
                  ? 'Sí, está listo'
                  : 'Sí, lo entregué'}
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            {confirming === 'ready'
              ? order.mode === 'delivery'
                ? `Le avisaremos a ${first} que su pedido está listo para el envío.`
                : `Le avisaremos a ${first} que puede recogerlo.`
              : `El pedido de ${first} pasará a entregados y ya no podrás cambiarlo.`}
          </p>
        </Sheet>
      ) : null}

      {rejecting ? (
        <Sheet
          title="Rechazar pedido"
          onClose={() => setRejecting(false)}
          footer={
            <>
              <button
                className="btn btn-s"
                onClick={() => setRejecting(false)}
              >
                Cancelar
              </button>
              <button
                className="btn btn-do"
                onClick={reject}
                disabled={busy}
              >
                {busy ? 'Rechazando…' : 'Rechazar pedido'}
              </button>
            </>
          }
        >
          <p className="muted">
            Pedido N.° {order.number} · {client} · {fdl(order.date)} {order.time}
          </p>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ font: '600 14px/20px var(--f)', marginBottom: 6 }}>
              Motivo del rechazo
            </legend>
            <div className={`opt-list ${reasonError ? 'err-b' : ''}`}>
              {MOTIVOS.map((item) => (
                <label
                  className={`opt ${reason === item ? 'sel' : ''}`}
                  key={item}
                >
                  <input
                    type="radio"
                    name="motivo"
                    value={item}
                    checked={reason === item}
                    onChange={() => {
                      setReason(item);
                      setReasonError('');
                    }}
                  />
                  <span className="grow">{item}</span>
                </label>
              ))}
            </div>
            {reasonError ? (
              <p className="ferr">
                <Icon name="alert" />
                {reasonError}
              </p>
            ) : null}
          </fieldset>
          <label className="field">
            <span>
              Mensaje para {first} <span className="opt">(opcional)</span>
            </span>
            <textarea
              className="inp"
              maxLength={160}
              value={message}
              placeholder="Ej. “Puedo hacerla para el lunes si te sirve”"
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <p className="hint">
            <Icon name="info" />
            <span>
              {first} verá el motivo en sus notificaciones y los productos
              vuelven a tu stock.
            </span>
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
