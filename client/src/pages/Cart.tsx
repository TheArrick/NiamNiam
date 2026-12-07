import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Art } from '../components/Art';
import { CalendarGrid, MonthNav, nextMonth } from '../components/Calendar';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { Alert, Empty, ErrorBanner, Field, RetryButton, Sheet } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { bs, dayOf, fd, fdl, isoOf, toMin, todayIso, diffDays } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type { Availability, Business } from '../types';

type Errors = Record<string, string>;

export function CartPage() {
  const { user } = useAuth();
  const { cart, setQty, restoreItem, update, subtotal } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const {
    data,
    error: businessError,
    reload: reloadBusiness,
    retrying: retryingBusiness,
  } = useFetch(
    cart.businessId ? `/businesses/${cart.businessId}` : null,
    [cart.businessId]
  );
  const business: Business | undefined = data?.business;
  const [availability, setAvailability] = useState<Availability | null>(null);
  // Si falló la consulta de horarios (por ejemplo, sin red) no validamos la
  // fecha ni la hora: no sabríamos si están bien.
  const [availabilityFailed, setAvailabilityFailed] = useState(false);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [availabilityNonce, setAvailabilityNonce] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [sheet, setSheet] = useState<'date' | 'time' | null>(null);
  const [cal, setCal] = useState(() => {
    const base = cart.date ? dayOf(cart.date) : new Date();
    return { year: base.getFullYear(), month: base.getMonth() };
  });
  const [why, setWhy] = useState<{ iso: string; text: string } | null>(null);

  const signature = cart.items
    .map((item: any) => `${item.productId}:${item.qty}`)
    .join('|');

  useEffect(() => {
    if (!cart.businessId || !cart.items.length) {
      setAvailability(null);
      setAvailabilityFailed(false);
      return undefined;
    }
    let alive = true;
    setLoadingAvailability(true);
    api(`/businesses/${cart.businessId}/availability`, {
      method: 'POST',
      body: {
        items: cart.items.map((item: any) => ({
          product: item.productId,
          qty: item.qty,
        })),
        days: 60,
      },
      auth: false,
    })
      .then((result) => {
        if (!alive) return;
        setAvailability(result);
        setAvailabilityFailed(false);
      })
      .catch(() => {
        if (!alive) return;
        setAvailability(null);
        setAvailabilityFailed(true);
      })
      .finally(() => {
        if (alive) setLoadingAvailability(false);
      });
    return () => {
      alive = false;
    };
  }, [cart.businessId, signature, availabilityNonce]);

  // Al volver la red, vuelve a pedir los horarios (los datos del negocio los
  // recarga useFetch solo).
  useEffect(() => {
    if (!availabilityFailed) return undefined;
    const retry = () => setAvailabilityNonce((n) => n + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [availabilityFailed]);

  const loadFailed = Boolean(businessError) || availabilityFailed;

  // Cuando vuelven los datos, borramos los errores de fecha y hora que se
  // marcaron sin poder comprobarlos.
  const [wasFailed, setWasFailed] = useState(false);
  useEffect(() => {
    if (loadFailed) {
      setWasFailed(true);
    } else if (wasFailed && availability) {
      setWasFailed(false);
      setErrors((previous) => ({ ...previous, date: '', time: '' }));
    }
  }, [loadFailed, wasFailed, availability]);

  const retryLoad = () => {
    if (businessError) reloadBusiness();
    if (availabilityFailed) setAvailabilityNonce((n) => n + 1);
  };
  const retryingLoad = retryingBusiness || (availabilityFailed && loadingAvailability);

  const removeOne = (item: any, index: number) => {
    setQty(item.key, 0);
    const businessId = cart.businessId;
    toast(`Quitaste ${item.name} del carrito`, {
      action: { label: 'Deshacer', fn: () => restoreItem(businessId, item, index) },
    });
  };

  const dayInfo = useMemo(() => {
    const map = new Map<string, any>();
    (availability?.calendar || []).forEach((day) => map.set(day.date, day));
    return map;
  }, [availability]);

  if (!cart.items.length) {
    return (
      <div className="scr">
        <Header title="Carrito" />
        <div className="content">
          <Empty
            icon="cart"
            title="Tu carrito está vacío"
            text="Explora los negocios y agrega lo que quieras pedir."
          >
            <Link className="btn btn-p" to="/">
              Explorar negocios
            </Link>
          </Empty>
        </div>
      </div>
    );
  }

  const pickup = business?.locations?.find(
    (location) => location.id === cart.pickupLocationId
  );
  const address = (user?.addresses || []).find(
    (item) => item.id === cart.addressId
  );

  const validate = () => {
    const next: Errors = {};
    if (!cart.name.trim()) next.name = 'Escribe quién recogerá el pedido.';
    if (!/^[67]\d{7}$/.test(cart.phone)) {
      next.phone = 'Escribe un celular de 8 dígitos que empiece con 6 o 7.';
    }
    if (cart.mode === 'delivery' && !address) {
      next.address = 'Elige una dirección de entrega.';
    }
    // Sin los horarios del negocio no podemos saber si la fecha y la hora
    // sirven; lo comprobamos cuando vuelvan los datos.
    if (loadFailed) return next;
    const day = cart.date ? dayInfo.get(cart.date) : null;
    if (!cart.date) next.date = 'Elige la fecha de retiro.';
    else if (!day?.ok) next.date = day?.reason || 'Elige otra fecha.';
    if (!cart.time) {
      next.time = cart.date
        ? 'Elige una hora dentro del horario del negocio.'
        : 'Primero elige la fecha.';
    } else if (day && !day.slots?.includes(cart.time)) {
      next.time = 'Esa hora ya no está disponible. Elige otra.';
    }
    return next;
  };

  const review = () => {
    if (!user) {
      navigate('/login', { state: { from: '/carrito', reason: 'checkout' } });
      return;
    }
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;
    navigate('/revisar');
  };

  const openDate = () => {
    const base = cart.date ? dayOf(cart.date) : new Date();
    setCal({ year: base.getFullYear(), month: base.getMonth() });
    setWhy(null);
    setSheet('date');
  };

  const pickDate = (iso: string, info: any) => {
    if (info.disabled) {
      setWhy({ iso, text: info.label || 'Ese día no está disponible.' });
      return;
    }
    const day = dayInfo.get(iso);
    const keepTime =
      cart.time && day?.slots?.includes(cart.time) ? cart.time : null;
    update({ date: iso, time: keepTime });
    setErrors((previous) => ({ ...previous, date: '', time: '' }));
    setSheet(null);
    if (!keepTime) setTimeout(() => setSheet('time'), 220);
  };

  const selectedDay = cart.date ? dayInfo.get(cart.date) : null;
  const slots: string[] = selectedDay?.slots || [];
  const selectedHours = selectedDay?.hours || null;
  const groups: [string, (slot: string) => boolean][] = [
    ['Mañana', (slot) => toMin(slot) < 720],
    ['Tarde', (slot) => toMin(slot) >= 720 && toMin(slot) < 1140],
    ['Noche', (slot) => toMin(slot) >= 1140],
  ];
  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <div className="scr">
      <Header title="Carrito" />
      <div className="content">
        <p className="muted">
          Pedido a{' '}
          <Link className="link" to={`/negocio/${cart.businessId}`}>
            {cart.businessName}
          </Link>
        </p>

        <div className="list">
          {cart.items.map((item: any, index: number) => (
            <div
              className="li"
              style={{ alignItems: 'flex-start' }}
              key={item.key}
            >
              <span
                className="ph"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 10,
                  overflow: 'hidden',
                  flex: 'none',
                }}
              >
                <Art kind={item.art} photo={item.photo} />
              </span>
              <span className="grow stack" style={{ gap: 2 }}>
                <b>{item.name}</b>
                <span className="muted">
                  {item.size}
                  {item.note ? ` · “${item.note}”` : ''}
                </span>
                <b className="num">{bs(item.price * item.qty)}</b>
              </span>
              <div
                className="stepper sm"
                role="group"
                aria-label={`Cantidad de ${item.name}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    item.qty === 1
                      ? removeOne(item, index)
                      : setQty(item.key, item.qty - 1)
                  }
                  aria-label={
                    item.qty === 1 ? 'Quitar del carrito' : 'Quitar uno'
                  }
                >
                  <Icon name={item.qty === 1 ? 'trash' : 'minus'} />
                </button>
                <span className="v">{item.qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(item.key, item.qty + 1)}
                  aria-label="Agregar uno"
                >
                  <Icon name="plus" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <div className="between">
            <span>Subtotal</span>
            <span className="num">{bs(subtotal)}</span>
          </div>
          {cart.mode === 'delivery' ? (
            <div className="between">
              <span>Envío</span>
              <span className="muted" style={{ textAlign: 'right' }}>
                Costo a coordinar por WhatsApp
              </span>
            </div>
          ) : null}
          <div className="between">
            <b>{cart.mode === 'delivery' ? 'Total sin envío' : 'Total'}</b>
            <b className="num">{bs(subtotal)}</b>
          </div>
        </div>
        <hr className="sep" />

        <h2 className="h-sec">Datos del pedido</h2>
        {errorCount ? (
          <ErrorBanner
            error={`Revisa ${errorCount} ${
              errorCount === 1 ? 'dato' : 'datos'
            } antes de continuar.`}
          />
        ) : null}

        <Field
          label="Nombre de quien recoge"
          htmlFor="c-name"
          error={errors.name}
          hint="Lo completamos desde tu perfil."
        >
          <input
            className={`inp ${errors.name ? 'bad' : ''}`}
            id="c-name"
            value={cart.name}
            onChange={(event) => {
              update({ name: event.target.value });
              setErrors((previous) => ({ ...previous, name: '' }));
            }}
          />
        </Field>

        <Field
          label="Celular con WhatsApp"
          htmlFor="c-phone"
          error={errors.phone}
          hint="Aquí te llegará el resumen cuando acepten tu pedido."
        >
          <input
            className={`inp ${errors.phone ? 'bad' : ''}`}
            id="c-phone"
            inputMode="numeric"
            maxLength={8}
            value={cart.phone}
            onChange={(event) => {
              update({ phone: event.target.value.replace(/\D/g, '').slice(0, 8) });
              setErrors((previous) => ({ ...previous, phone: '' }));
            }}
          />
        </Field>

        <div className="chips" role="radiogroup" aria-label="Forma de entrega">
          <button
            type="button"
            className={`chip ${cart.mode === 'local' ? 'on' : ''}`}
            role="radio"
            aria-checked={cart.mode === 'local'}
            onClick={() => update({ mode: 'local' })}
          >
            <Icon name="store" />
            Retiro en el local
          </button>
          <button
            type="button"
            className={`chip ${cart.mode === 'delivery' ? 'on' : ''}`}
            role="radio"
            aria-checked={cart.mode === 'delivery'}
            onClick={() => update({ mode: 'delivery' })}
          >
            <Icon name="pin" />
            Envío a domicilio
          </button>
        </div>

        {cart.mode === 'delivery' ? (
          <fieldset
            className="field"
            style={{ border: 0, padding: 0, margin: 0 }}
          >
            <legend
              style={{ font: '600 14px/20px var(--f)', marginBottom: 6 }}
            >
              Dirección de entrega
            </legend>
            {user?.addresses?.length ? (
              <div className={`opt-list ${errors.address ? 'err-b' : ''}`}>
                {user.addresses.map((item) => (
                  <label
                    className={`opt ${cart.addressId === item.id ? 'sel' : ''}`}
                    key={item.id}
                  >
                    <input
                      type="radio"
                      name="caddr"
                      value={item.id}
                      checked={cart.addressId === item.id}
                      onChange={() => {
                        update({ addressId: item.id });
                        setErrors((previous) => ({ ...previous, address: '' }));
                      }}
                    />
                    <span className="grow">
                      <b>{item.name || item.address}</b>
                      {item.name ? (
                        <span className="muted" style={{ display: 'block' }}>
                          {item.address}
                        </span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <Alert kind="w" title="Todavía no tienes direcciones">
                Agrega una para que el negocio sepa dónde entregar tu pedido.
              </Alert>
            )}
            {errors.address ? (
              <p className="ferr">
                <Icon name="alert" />
                {errors.address}
              </p>
            ) : null}
            <Link
              className="btn btn-s"
              style={{ marginTop: 8 }}
              to="/direcciones/nuevo?from=cart"
            >
              <Icon name="plus" />
              Agregar dirección
            </Link>
            <p className="hint">
              <Icon name="wa" />
              El costo del envío no está incluido: lo coordinas con el negocio
              por WhatsApp.
            </p>
          </fieldset>
        ) : business?.locations?.length && business.locations.length > 1 ? (
          <fieldset
            className="field"
            style={{ border: 0, padding: 0, margin: 0 }}
          >
            <legend
              style={{ font: '600 14px/20px var(--f)', marginBottom: 6 }}
            >
              ¿En qué sucursal recoges?
            </legend>
            <div className="opt-list">
              {business.locations.map((location) => (
                <label
                  className={`opt ${
                    cart.pickupLocationId === location.id ? 'sel' : ''
                  }`}
                  key={location.id}
                >
                  <input
                    type="radio"
                    name="cloc"
                    value={location.id}
                    checked={cart.pickupLocationId === location.id}
                    onChange={() =>
                      update({ pickupLocationId: location.id })
                    }
                  />
                  <span className="grow">
                    <b>{location.name}</b>
                    <span className="muted" style={{ display: 'block' }}>
                      {location.address}, {location.zone}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : pickup ? (
          <p className="hint">
            <Icon name="pin" />
            {pickup.address}, {pickup.zone}
          </p>
        ) : null}

        {loadFailed ? (
          <div className="stack" style={{ gap: 8 }}>
            <Alert
              kind="w"
              title="No pudimos cargar los horarios del negocio. Revisa tu conexión."
            />
            <RetryButton onRetry={retryLoad} retrying={retryingLoad} />
          </div>
        ) : null}

        <div className="grid2">
          <Field label="Fecha de retiro" error={errors.date}>
            <button
              type="button"
              className="picker"
              onClick={openDate}
              aria-label={`Fecha de retiro: ${
                cart.date ? fdl(cart.date) : 'sin elegir'
              }`}
            >
              {cart.date ? (
                <span>{fd(cart.date)}</span>
              ) : (
                <span className="ph">Elegir fecha</span>
              )}
              <Icon name="cal" />
            </button>
          </Field>
          <Field label="Hora de retiro" error={errors.time}>
            <button
              type="button"
              className="picker"
              onClick={() => {
                if (!cart.date) return;
                setSheet('time');
              }}
              disabled={!cart.date}
              aria-label={`Hora de retiro: ${cart.time || 'sin elegir'}`}
            >
              {cart.time ? (
                <span>{cart.time}</span>
              ) : (
                <span className="ph">
                  {cart.date ? 'Elegir hora' : 'Elige la fecha'}
                </span>
              )}
              <Icon name="clock" />
            </button>
          </Field>
        </div>

        {selectedHours ? (
          <p className="hint">
            <Icon name="clock" />
            {business?.name} atiende de {selectedHours[0]} a {selectedHours[1]}.
          </p>
        ) : null}
      </div>

      {!user ? (
        <div style={{ padding: '0 16px' }}>
          <Alert kind="i" title="Inicia sesión para hacer tu pedido">
            Guardamos tu carrito. Ingresa o crea una cuenta y vuelves aquí para
            enviarlo.
          </Alert>
        </div>
      ) : null}

      <div className="footer">
        <Link className="btn btn-s" to={`/negocio/${cart.businessId}`}>
          Seguir comprando
        </Link>
        <button type="button" className="btn btn-p" onClick={review}>
          {user ? 'Revisar pedido' : 'Ingresar para pedir'}
        </button>
      </div>

      {sheet === 'date' ? (
        <Sheet title="Fecha de retiro" onClose={() => setSheet(null)}>
          <MonthNav
            year={cal.year}
            month={cal.month}
            onChange={(delta: number) =>
              setCal((previous) => nextMonth(previous.year, previous.month, delta))
            }
          />
          <CalendarGrid
            year={cal.year}
            month={cal.month}
            selected={cart.date}
            dayInfo={(iso: string) => {
              const day = dayInfo.get(iso);
              // Días fuera del calendario de disponibilidad: pasados o muy lejanos.
              if (!day) {
                return {
                  disabled: true,
                  className: 'off',
                  label: diffDays(iso) < 0 ? 'Ese día ya pasó.' : 'Todavía no se puede pedir para ese día.',
                };
              }
              if (!day.ok) {
                return {
                  disabled: true,
                  className: 'off',
                  label: day.reason || 'No disponible',
                };
              }
              return {
                className: day.slots?.length ? '' : 'off',
                label: `${day.slots?.length || 0} horarios`,
              };
            }}
            onSelect={pickDate}
          />
          {why ? (
            <Alert kind="w" title={`${fdl(why.iso)} no está disponible`}>
              {why.text}
            </Alert>
          ) : (
            <p className="hint">
              <Icon name="info" />
              Los días tachados no están disponibles; tócalos para saber por qué.
            </p>
          )}
        </Sheet>
      ) : null}

      {sheet === 'time' ? (
        <Sheet title="Hora de retiro" onClose={() => setSheet(null)}>
          <p className="muted">
            {fdl(cart.date)} ·{' '}
            {selectedHours
              ? `${business?.name || 'El negocio'} atiende de ${selectedHours[0]} a ${selectedHours[1]}.`
              : 'Elige una hora disponible.'}
          </p>
          {slots.length ? (
            groups.map(([label, test]) => {
              const list = slots.filter(test);
              if (!list.length) return null;
              return (
                <div className="stack" key={label}>
                  <p className="lbl">{label}</p>
                  <div className="slots">
                    {list.map((slot) => (
                      <button
                        type="button"
                        className={`chip ${cart.time === slot ? 'on' : ''}`}
                        key={slot}
                        onClick={() => {
                          update({ time: slot });
                          setErrors((previous) => ({ ...previous, time: '' }));
                          setSheet(null);
                        }}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          ) : (
            <Alert kind="w" title="No quedan horarios para ese día">
              Elige otra fecha para tu pedido.
            </Alert>
          )}
        </Sheet>
      ) : null}
    </div>
  );
}
