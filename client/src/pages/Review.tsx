import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { ErrorBanner } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../lib/api';
import { bs, fdl } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Review() {
  const { user } = useAuth();
  const { cart, clear, subtotal } = useCart();
  const navigate = useNavigate();
  const { data: businessData } = useFetch(
    cart.businessId ? `/businesses/${cart.businessId}` : null,
    [cart.businessId]
  );
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  if (!cart.items.length) return <Navigate to="/carrito" replace />;

  const pickup = businessData?.business?.locations?.find(
    (location: any) => location.id === cart.pickupLocationId
  );
  const address = (user?.addresses || []).find(
    (item) => item.id === cart.addressId
  );

  const send = async () => {
    setError('');
    setSending(true);
    try {
      const data = await api('/orders', {
        method: 'POST',
        body: {
          business: cart.businessId,
          items: cart.items.map((item: any) => ({
            product: item.productId,
            size: item.size,
            qty: item.qty,
            note: item.note,
          })),
          date: cart.date,
          time: cart.time,
          mode: cart.mode,
          pickupLocationId: cart.pickupLocationId,
          deliveryAddressId: cart.addressId,
          clientName: cart.name,
          clientPhone: cart.phone,
        },
      });
      clear();
      navigate(`/pedido-enviado/${data.order.id}`, { replace: true });
    } catch (err: any) {
      setError(err.message || 'No pudimos enviar tu pedido.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="scr">
      <Header title="Resumen del pedido" />
      <div className="content">
        <ErrorBanner error={error} />
        <div>
          <p className="lbl">Revisa antes de enviar</p>
          <h2 className="h-tit">{cart.businessName}</h2>
        </div>

        <div className="list">
          {cart.items.map((item: any) => (
            <div
              className="li"
              style={{ alignItems: 'flex-start' }}
              key={item.key}
            >
              <span className="grow">
                <span>
                  {item.qty} × {item.name}
                  {item.size ? ` (${item.size})` : ''}
                </span>
                {item.note ? (
                  <span className="muted" style={{ display: 'block' }}>
                    Nota: “{item.note}”
                  </span>
                ) : null}
              </span>
              <span className="num">{bs(item.qty * item.price)}</span>
            </div>
          ))}
          {cart.mode === 'delivery' ? (
            <div className="li">
              <span className="grow">Envío</span>
              <span className="muted">Costo a coordinar por WhatsApp</span>
            </div>
          ) : null}
          <div className="li">
            <b className="grow">
              {cart.mode === 'delivery' ? 'Total sin envío' : 'Total'}
            </b>
            <b className="num">{bs(subtotal)}</b>
          </div>
        </div>

        <div className="soft stack">
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name="user" />
            Recoge: <b>{cart.name}</b>
          </div>
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name="wa" />
            WhatsApp: {cart.phone}
          </div>
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name={cart.mode === 'local' ? 'store' : 'pin'} />
            {cart.mode === 'local'
              ? `Retiro en ${
                  pickup?.name || cart.businessName
                }${pickup ? ` · ${pickup.address}` : ''}`
              : `Envío a ${
                  address?.name ? `${address.name}: ` : ''
                }${address?.address || 'dirección por confirmar'}`}
          </div>
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name="cal" />
            {fdl(cart.date)} · {cart.time}
          </div>
        </div>

        <p className="hint">
          <Icon name="info" />
          <span>
            Esto es una solicitud: {cart.businessName} tiene 24 horas para
            aceptarla. Si la acepta, te llegará el resumen por WhatsApp para
            coordinar el pago.
          </span>
        </p>
      </div>

      <div className="footer">
        <Link className="btn btn-s" to="/carrito">
          Atrás
        </Link>
        <button
          type="button"
          className="btn btn-p"
          onClick={send}
          disabled={sending}
        >
          {sending ? 'Enviando…' : 'Enviar pedido'}
        </button>
      </div>
    </div>
  );
}
