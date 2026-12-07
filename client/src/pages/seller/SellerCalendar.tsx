import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarGrid, MonthNav, nextMonth } from '../../components/Calendar';
import { Header, TabBar } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Alert, Empty, Sheet, StatusTag } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import {
  DOWL,
  cap,
  dayOf,
  diffDays,
  fdl,
  hoursOn,
  itemsLine,
  todayIso,
} from '../../lib/format';
import { HOURS } from '../../lib/constants';
import { useFetch } from '../../lib/useFetch';

const ACTIVE = ['pendiente', 'aceptado', 'listo'];

export function SellerCalendar() {
  const [params] = useSearchParams();
  const { toast } = useToast();
  const {
    data: mine,
    loading: loadingBusiness,
    error: businessError,
    reload: reloadBusiness,
    retrying: retryingBusiness,
  } = useFetch('/businesses/mine');
  const {
    data: incoming,
    loading: loadingOrders,
    error: ordersError,
    reload: reloadOrders,
    retrying: retryingOrders,
  } = useFetch('/orders');
  const business = mine?.business;
  // Siempre el negocio más reciente: "Deshacer" se toca después de recargar.
  const businessRef = useRef<any>(null);
  businessRef.current = business;
  const orders = incoming?.orders || [];
  const initial = params.get('date') || todayIso();
  const [selected, setSelected] = useState(initial);
  const [cal, setCal] = useState(() => {
    const base = dayOf(initial);
    return { year: base.getFullYear(), month: base.getMonth() };
  });
  const [sheet, setSheet] = useState<null | 'hours'>(null);
  const [range, setRange] = useState<[string, string]>(['08:00', '18:00']);
  const [saving, setSaving] = useState(false);

  const countByDate = useMemo(() => {
    const map = new Map<string, number>();
    orders.forEach((order: any) => {
      if (!ACTIVE.includes(order.status)) return;
      map.set(order.date, (map.get(order.date) || 0) + 1);
    });
    return map;
  }, [orders]);

  if (loadingBusiness || loadingOrders) {
    return (
      <div className="scr">
        <Header title="Calendario" big back={false} />
        <div className="content">
          <div className="sk" style={{ height: 320, borderRadius: 14 }} />
          <div className="sk" style={{ height: 100 }} />
        </div>
      </div>
    );
  }

  if (businessError || ordersError || !business) {
    return (
      <div className="scr">
        <Header title="Calendario" big back={false} />
        <div className="content">
          <Empty
            icon="wifi"
            title="No pudimos cargar tu calendario"
            text={
              businessError?.message ||
              ordersError?.message ||
              'Revisa tu conexión e inténtalo otra vez.'
            }
            onRetry={() => {
              // Solo se recarga lo que falló, para no tapar la pantalla de error.
              if (businessError) reloadBusiness();
              if (ordersError) reloadOrders();
              if (!businessError && !ordersError) reloadBusiness();
            }}
            retrying={retryingBusiness || retryingOrders}
          />
        </div>
      </div>
    );
  }

  const hours = hoursOn(business, selected);
  const normal = business.week?.[String(dayOf(selected).getDay())] || null;
  const special = (business.exceptions || []).find(
    (exception: any) => exception.date === selected
  );
  const dayOrders = orders
    .filter(
      (order: any) => order.date === selected && ACTIVE.includes(order.status)
    )
    .sort((a: any, b: any) => a.time.localeCompare(b.time));
  const future = diffDays(selected) >= 0;

  const patchExceptions = async (exceptions: any[], message: string, action?: any) => {
    setSaving(true);
    try {
      await api(`/businesses/${business.id}`, {
        method: 'PATCH',
        body: {
          exceptions: exceptions.map((exception) => ({
            date: exception.date,
            closed: exception.closed,
            hours: exception.hours,
          })),
        },
      });
      reloadBusiness();
      setSheet(null);
      toast(message, action ? { action } : undefined);
    } catch (err: any) {
      toast(err.message || 'No pudimos guardar el horario.', { kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openHours = () => {
    setRange(
      special && !special.closed && special.hours?.length
        ? [special.hours[0], special.hours[1]]
        : normal
        ? [normal[0], normal[1]]
        : ['08:00', '18:00']
    );
    setSheet('hours');
  };

  const saveHours = () => {
    if (range[0] >= range[1]) {
      toast('La hora de cierre debe ser después de la de apertura.', { kind: 'error' });
      return;
    }
    const rest = (business.exceptions || []).filter(
      (exception: any) => exception.date !== selected
    );
    patchExceptions(
      [...rest, { date: selected, closed: false, hours: range }],
      'Guardaste el horario de este día.'
    );
  };

  const closeDay = () => {
    const date = selected;
    const rest = (business.exceptions || []).filter(
      (exception: any) => exception.date !== date
    );
    // Lo que había antes para ese día: un horario especial o el horario fijo.
    const before = special
      ? { date, closed: special.closed, hours: special.hours || [] }
      : null;
    const undo = () => {
      const current = businessRef.current?.exceptions || [];
      const others = current.filter((exception: any) => exception.date !== date);
      patchExceptions(
        before ? [...others, before] : others,
        `Volviste al horario anterior del ${DOWL[dayOf(date).getDay()]}.`
      );
    };
    patchExceptions(
      [...rest, { date, closed: true, hours: [] }],
      `Cerraste el ${DOWL[dayOf(date).getDay()]}. Nadie podrá pedir para ese día.`,
      { label: 'Deshacer', fn: undo }
    );
  };

  const resetDay = () => {
    const rest = (business.exceptions || []).filter(
      (exception: any) => exception.date !== selected
    );
    patchExceptions(rest, 'Volviste al horario normal.');
  };

  return (
    <div className="scr">
      <Header title="Calendario" big back={false} />
      <div className="content">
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
          selected={selected}
          dayInfo={(iso: string) => {
            const dayHours = hoursOn(business, iso);
            const count = countByDate.get(iso) || 0;
            return {
              className: !dayHours ? 'closed' : count ? 'has' : '',
              label: !dayHours ? 'cerrado' : count ? `${count} pedidos` : '',
            };
          }}
          onSelect={(iso: string) => setSelected(iso)}
        />
        <div className="legend">
          <span>
            <i style={{ background: 'var(--exito)' }} />
            Con pedidos
          </span>
          <span style={{ color: '#8C7F78' }}>Cerrado</span>
        </div>
        <hr className="sep" />

        <div className="between">
          <h2 className="h-sec" style={{ fontSize: 16 }}>
            {fdl(selected)}
          </h2>
          {hours ? (
            <span className="muted num">
              {dayOrders.length} {dayOrders.length === 1 ? 'pedido' : 'pedidos'}
            </span>
          ) : null}
        </div>

        <div className="soft stack">
          <div className="meta" style={{ color: 'var(--texto)' }}>
            <Icon name={hours ? 'clock' : 'info'} />
            {hours ? (
              <span>
                {special ? 'Horario especial' : 'Atiendes'}:{' '}
                <b>{hours[0]} a {hours[1]}</b>
              </span>
            ) : (
              <span>
                <b>Cerrado</b>
                {special ? ' (día especial)' : ' según tu horario fijo'}
              </span>
            )}
          </div>
          {future ? (
            hours ? (
              <>
                <div className="grid2">
                  <button
                    type="button"
                    className="btn btn-s btn-sm"
                    onClick={openHours}
                    disabled={saving}
                  >
                    Cambiar horario
                  </button>
                  <button
                    type="button"
                    className="btn btn-s btn-sm"
                    onClick={closeDay}
                    disabled={saving}
                  >
                    Cerrar este día
                  </button>
                </div>
                {special ? (
                  <button
                    type="button"
                    className="link"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={resetDay}
                    disabled={saving}
                  >
                    Volver al horario normal (
                    {normal ? `${normal[0]} a ${normal[1]}` : 'cerrado'})
                  </button>
                ) : null}
              </>
            ) : (
              <div className="grid2">
                <button
                  type="button"
                  className="btn btn-s btn-sm"
                  onClick={special && normal ? resetDay : openHours}
                  disabled={saving}
                >
                  <Icon name="check" />
                  Abrir este día
                </button>
                <Link className="btn btn-s btn-sm" to="/vendedor/horario">
                  <Icon name="cal" />
                  Horario fijo
                </Link>
              </div>
            )
          ) : null}
        </div>

        {dayOrders.length ? (
          <div className="list">
            {dayOrders.map((order: any) => (
              <Link
                className="li"
                to={`/vendedor/pedidos/${order.id}`}
                key={order.id}
              >
                <b className="num" style={{ width: 48 }}>
                  {order.time}
                </b>
                <span className="grow">
                  <span>{itemsLine(order)}</span>
                  <span className="muted" style={{ display: 'block' }}>
                    {order.clientName}
                  </span>
                </span>
                <StatusTag status={order.status} />
              </Link>
            ))}
          </div>
        ) : hours ? (
          <p className="muted">No tienes pedidos para este día.</p>
        ) : null}
      </div>
      <TabBar active="/vendedor/calendario" />

      {sheet === 'hours' ? (
        <Sheet
          title="Horario de este día"
          onClose={() => setSheet(null)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setSheet(null)}>
                Cancelar
              </button>
              <button
                className="btn btn-p"
                onClick={saveHours}
                disabled={saving}
              >
                {saving ? 'Guardando…' : 'Guardar horario'}
              </button>
            </>
          }
        >
          <p className="muted">
            <b style={{ color: 'var(--texto)' }}>{fdl(selected)}</b>. Solo
            cambia este día; tu horario fijo de los{' '}
            {cap(
              ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][
                dayOf(selected).getDay()
              ]
            ).toLowerCase()}{' '}
            ({normal ? `${normal[0]} a ${normal[1]}` : 'cerrado'}) sigue igual.
          </p>
          <div className="grid2">
            <label className="field">
              <span>Abre</span>
              <select
                className="inp"
                value={range[0]}
                onChange={(event) =>
                  setRange([event.target.value, range[1]])
                }
              >
                {HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Cierra</span>
              <select
                className="inp"
                value={range[1]}
                onChange={(event) =>
                  setRange([range[0], event.target.value])
                }
              >
                {HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {range[0] >= range[1] ? (
            <Alert kind="e" title="La hora de cierre debe ser después de la de apertura." />
          ) : null}
        </Sheet>
      ) : null}
    </div>
  );
}
