import { useEffect, useMemo, useState } from 'react';
import { CalendarGrid, MonthNav, nextMonth } from '../../components/Calendar';
import { Header } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Alert, Empty, Sheet } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { HOURS } from '../../lib/constants';
import {
  cap,
  dayOf,
  diffDays,
  DOWL,
  fdl,
  todayIso,
  toMin,
} from '../../lib/format';
import { useFetch } from '../../lib/useFetch';

type Week = Record<string, [string, string] | null>;
type Exception = { date: string; closed: boolean; hours: string[] };

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const ACTIVE = ['pendiente', 'aceptado', 'listo'];

const normalizeExceptions = (list: any[]) =>
  (list || [])
    .map((exception) => ({
      date: exception.date,
      closed: Boolean(exception.closed),
      hours: exception.closed ? [] : [...(exception.hours || [])],
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

export function SellerHours() {
  const { toast } = useToast();
  const { data, loading, error, reload, retrying } = useFetch('/businesses/mine');
  const business = data?.business;
  // Pedidos del negocio: para avisar si un cambio de horario afecta a alguno.
  const orders = useFetch('/orders').data?.orders || [];

  const [week, setWeek] = useState<Week>({});
  const [exceptions, setExceptions] = useState<Exception[]>([]);
  const [initFor, setInitFor] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [cal, setCal] = useState(() => {
    const base = new Date();
    return { year: base.getFullYear(), month: base.getMonth() };
  });
  const [draft, setDraft] = useState<{
    iso: string | null;
    open: boolean;
    hours: [string, string];
  }>({ iso: null, open: true, hours: ['09:00', '13:00'] });

  useEffect(() => {
    if (!business || initFor === business.id) return;
    setWeek({ ...(business.week || {}) });
    setExceptions(normalizeExceptions(business.exceptions));
    setInitFor(business.id);
  }, [business, initFor]);

  const dirty = useMemo(() => {
    if (!business) return false;
    const currentWeek = JSON.stringify(
      Object.fromEntries(
        DAYS.map((day) => [
          day,
          week[String(day)] ? week[String(day)] : null,
        ])
      )
    );
    const originalWeek = JSON.stringify(
      Object.fromEntries(
        DAYS.map((day) => [
          day,
          business.week?.[String(day)] ? business.week[String(day)] : null,
        ])
      )
    );
    if (currentWeek !== originalWeek) return true;
    return (
      JSON.stringify(normalizeExceptions(exceptions)) !==
      JSON.stringify(normalizeExceptions(business.exceptions))
    );
  }, [business, week, exceptions]);

  const orderCount = (iso: string) =>
    orders.filter(
      (order: any) => order.date === iso && ACTIVE.includes(order.status)
    ).length;

  const future = exceptions
    .filter((exception) => diffDays(exception.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const toggleDay = (day: number) => {
    const key = String(day);
    setWeek((previous) => ({
      ...previous,
      [key]: previous[key]
        ? null
        : business?.week?.[key] || ['08:00', '18:00'],
    }));
    setErrors((previous) => ({ ...previous, [`wk${day}`]: '' }));
  };

  const setDayHour = (day: number, index: 0 | 1, value: string) => {
    const key = String(day);
    setWeek((previous) => {
      const hours = previous[key] || ['08:00', '18:00'];
      const next: [string, string] = [hours[0], hours[1]];
      next[index] = value;
      return { ...previous, [key]: next };
    });
    setErrors((previous) => ({ ...previous, [`wk${day}`]: '' }));
  };

  const openSheet = () => {
    const now = new Date();
    setCal({ year: now.getFullYear(), month: now.getMonth() });
    setDraft({ iso: null, open: true, hours: ['09:00', '13:00'] });
    setSheet(true);
  };

  const pickDate = (iso: string) => {
    if (diffDays(iso) < 0) return;
    const existing = exceptions.find((exception) => exception.date === iso);
    const normal = week[String(dayOf(iso).getDay())];
    setDraft({
      iso,
      open: existing ? !existing.closed : Boolean(normal),
      hours: existing?.hours?.length
        ? [existing.hours[0], existing.hours[1]]
        : normal || ['09:00', '13:00'],
    });
  };

  const saveException = () => {
    if (!draft.iso) return;
    if (draft.open && toMin(draft.hours[0]) >= toMin(draft.hours[1])) {
      toast('La hora de cierre debe ser después de la de apertura.', { kind: 'error' });
      return;
    }
    const iso = draft.iso;
    const before = exceptions.find((exception) => exception.date === iso) || null;
    const next = exceptions.filter(
      (exception) => exception.date !== draft.iso
    );
    next.push({
      date: draft.iso,
      closed: !draft.open,
      hours: draft.open ? [...draft.hours] : [],
    });
    setExceptions(next);
    setSheet(false);
    const affected = draftImpact(draft.iso, draft.open, draft.hours).affected;
    toast(
      affected.length
        ? `Agregaste el día especial. Avisa a ${affected.length} ${
            affected.length === 1 ? 'cliente' : 'clientes'
          } por WhatsApp y toca “Guardar cambios”.`
        : !draft.open
        ? `Cerraste el ${DOWL[dayOf(draft.iso).getDay()]}. Nadie podrá pedir para ese día. Toca “Guardar cambios” para aplicarlo.`
        : 'Agregaste el día especial. Toca “Guardar cambios” para aplicarlo.',
      // Al cerrar un día, "Deshacer" deja ese día como estaba antes.
      !draft.open
        ? {
            action: {
              label: 'Deshacer',
              fn: () =>
                setExceptions((previous) => {
                  const others = previous.filter((exception) => exception.date !== iso);
                  return before ? [...others, before] : others;
                }),
            },
          }
        : undefined
    );
  };

  // Pedidos activos de una fecha y cuáles quedan fuera si se cierra o se
  // cambia el horario de ese día.
  const draftImpact = (
    iso: string | null,
    open: boolean,
    hours: [string, string]
  ) => {
    const dayOrders = iso
      ? orders.filter(
          (order: any) => order.date === iso && ACTIVE.includes(order.status)
        )
      : [];
    const affected = open
      ? dayOrders.filter(
          (order: any) =>
            toMin(order.time) < toMin(hours[0]) ||
            toMin(order.time) >= toMin(hours[1])
        )
      : dayOrders;
    return {
      dayOrders,
      affected,
      pending: affected.filter((order: any) => order.status === 'pendiente')
        .length,
      accepted: affected.filter((order: any) => order.status !== 'pendiente')
        .length,
    };
  };

  const removeException = (iso: string) => {
    setExceptions((previous) =>
      previous.filter((exception) => exception.date !== iso)
    );
    toast('Quitaste el día especial.');
  };

  const save = async () => {
    const next: Record<string, string> = {};
    DAYS.forEach((day) => {
      const hours = week[String(day)];
      if (hours && toMin(hours[0]) >= toMin(hours[1])) {
        next[`wk${day}`] =
          'La hora de cierre debe ser después de la de apertura.';
      }
    });
    setErrors(next);
    if (Object.keys(next).length) {
      toast('Revisa los horarios marcados.', { kind: 'error' });
      return;
    }
    setSaving(true);
    try {
      await api(`/businesses/${business.id}`, {
        method: 'PATCH',
        body: { week, exceptions },
      });
      reload();
      toast('Guardaste tu horario de atención.');
    } catch (err: any) {
      toast(err.message || 'No pudimos guardar el horario.', { kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="scr">
        <Header title="Horario de atención" />
        <div className="content">
          <div className="sk" style={{ height: 320 }} />
          <div className="sk" style={{ height: 100 }} />
        </div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="scr">
        <Header title="Horario de atención" />
        <div className="content">
          <Empty
            icon="wifi"
            title="No pudimos cargar tu horario"
            text={error?.message || 'Revisa tu conexión e inténtalo otra vez.'}
            onRetry={reload}
            retrying={retrying}
          />
        </div>
      </div>
    );
  }

  const draftNormal = draft.iso
    ? week[String(dayOf(draft.iso).getDay())]
    : null;
  const impact = draftImpact(draft.iso, draft.open, draft.hours);
  const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;

  return (
    <div className="scr">
      <Header title="Horario de atención" />
      <div className="content">
        <p className="muted">
          Este es tu horario fijo. Los clientes solo pueden elegir días y horas
          dentro de él.
        </p>

        <div className="list">
          {DAYS.map((day) => {
            const hours = week[String(day)];
            return (
              <div
                className="li"
                style={{ flexWrap: 'wrap', gap: 10 }}
                key={day}
              >
                <label
                  className="row"
                  style={{ flex: 1, minWidth: 120, cursor: 'pointer' }}
                >
                  <span className="switch">
                    <input
                      type="checkbox"
                      checked={Boolean(hours)}
                      aria-label={`Atiendo el ${DOWL[day]}`}
                      onChange={() => toggleDay(day)}
                    />
                    <span />
                  </span>
                  <b style={{ fontSize: 15 }}>{cap(DOWL[day])}</b>
                </label>
                {hours ? (
                  <div className="row">
                    <select
                      className="inp"
                      style={{
                        minHeight: 40,
                        padding: '6px 32px 6px 10px',
                        width: 96,
                        backgroundPosition: 'right 6px center',
                      }}
                      value={hours[0]}
                      aria-label={`Desde el ${DOWL[day]}`}
                      onChange={(event) =>
                        setDayHour(day, 0, event.target.value)
                      }
                    >
                      {HOURS.map((hour) => (
                        <option key={hour} value={hour}>
                          {hour}
                        </option>
                      ))}
                    </select>
                    <span className="muted">a</span>
                    <select
                      className="inp"
                      style={{
                        minHeight: 40,
                        padding: '6px 32px 6px 10px',
                        width: 96,
                        backgroundPosition: 'right 6px center',
                      }}
                      value={hours[1]}
                      aria-label={`Hasta el ${DOWL[day]}`}
                      onChange={(event) =>
                        setDayHour(day, 1, event.target.value)
                      }
                    >
                      {HOURS.map((hour) => (
                        <option key={hour} value={hour}>
                          {hour}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="muted">Cerrado</span>
                )}
                {errors[`wk${day}`] ? (
                  <div style={{ width: '100%' }}>
                    <p className="ferr">
                      <Icon name="alert" />
                      {errors[`wk${day}`]}
                    </p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="stack">
          <h2 className="h-sec" style={{ fontSize: 16 }}>
            Días especiales
          </h2>
          <p className="muted">
            ¿Un día atiendes media jornada, más horas o no abres? Agrégalo aquí y
            los clientes solo podrán pedir en ese horario.
          </p>
          {future.length ? (
            <div className="list">
              {future.map((exception) => {
                const count = orderCount(exception.date);
                return (
                  <div className="li" key={exception.date}>
                    <span className="li-ic">
                      <Icon name="cal" />
                    </span>
                    <span className="grow">
                      <b>{fdl(exception.date)}</b>
                      <span className="muted" style={{ display: 'block' }}>
                        {exception.closed
                          ? 'Cerrado todo el día'
                          : `Horario especial: ${exception.hours[0]} a ${exception.hours[1]}`}
                      </span>
                      {count ? (
                        <span
                          className="hint"
                          style={{ color: 'var(--aviso)' }}
                        >
                          <Icon name="alert" />
                          Tienes {count}{' '}
                          {count === 1 ? 'pedido' : 'pedidos'} ese día. Avísales
                          por WhatsApp.
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      className="ibtn"
                      onClick={() => removeException(exception.date)}
                      aria-label="Quitar día especial"
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">No tienes días especiales programados.</p>
          )}
          <button type="button" className="btn btn-s" onClick={openSheet}>
            <Icon name="plus" />
            Agregar día especial
          </button>
        </div>

        <Alert kind="i" title="¿Qué pasa con los pedidos si cierras un día?">
          No se cancelan solos. Los pendientes puedes rechazarlos desde Pedidos
          (si no respondes, vencen en 24 horas). A los aceptados avísales por
          WhatsApp para cambiar la fecha o cancelar.
        </Alert>
      </div>

      <div className="footer">
        <button
          type="button"
          className="btn btn-s"
          onClick={() => {
            setWeek({ ...(business.week || {}) });
            setExceptions(normalizeExceptions(business.exceptions));
            setErrors({});
          }}
          disabled={!dirty || saving}
        >
          Descartar
        </button>
        <button
          type="button"
          className="btn btn-p"
          onClick={save}
          disabled={!dirty || saving}
        >
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>

      {sheet ? (
        <Sheet
          title="Agregar día especial"
          onClose={() => setSheet(false)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setSheet(false)}>
                Cancelar
              </button>
              <button
                className="btn btn-p"
                onClick={saveException}
                disabled={!draft.iso}
              >
                {!draft.open && impact.affected.length
                  ? `Cerrar igual (${plural(impact.affected.length, 'pedido', 'pedidos')})`
                  : !draft.open
                  ? 'Cerrar ese día'
                  : 'Guardar día'}
              </button>
            </>
          }
        >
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
            selected={draft.iso || ''}
            dayInfo={(iso: string) =>
              diffDays(iso) < 0
                ? { disabled: true, className: 'off', label: 'día pasado' }
                : exceptions.some((exception) => exception.date === iso)
                ? { className: 'has', label: 'ya tiene horario especial' }
                : {}
            }
            onSelect={pickDate}
          />
          {draft.iso ? (
            <>
              <p className="muted">
                <b style={{ color: 'var(--texto)' }}>{fdl(draft.iso)}</b> ·
                horario normal:{' '}
                {(draftNormal || ['Cerrado']).join(' a ')}
              </p>
              <label className="between card" style={{ cursor: 'pointer', padding: '12px 14px' }}>
                <span>
                  <b style={{ fontSize: 15 }}>
                    {draft.open ? 'Atiendo ese día' : 'Cerrado ese día'}
                  </b>
                  <span className="hint" style={{ display: 'block' }}>
                    {draft.open
                      ? 'Elige a qué hora abres y cierras'
                      : 'Nadie podrá pedir para ese día'}
                  </span>
                </span>
                <span className="switch">
                  <input
                    type="checkbox"
                    checked={draft.open}
                    aria-label="Atiendo ese día"
                    onChange={(event) =>
                      setDraft((previous) => ({
                        ...previous,
                        open: event.target.checked,
                      }))
                    }
                  />
                  <span />
                </span>
              </label>
              {draft.open ? (
                <div className="grid2">
                  <label className="field">
                    <span>Abre</span>
                    <select
                      className="inp"
                      value={draft.hours[0]}
                      onChange={(event) =>
                        setDraft((previous) => ({
                          ...previous,
                          hours: [event.target.value, previous.hours[1]],
                        }))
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
                      value={draft.hours[1]}
                      onChange={(event) =>
                        setDraft((previous) => ({
                          ...previous,
                          hours: [previous.hours[0], event.target.value],
                        }))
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
              ) : null}
              {draft.open &&
              toMin(draft.hours[0]) >= toMin(draft.hours[1]) ? (
                <p className="ferr">
                  <Icon name="alert" />
                  La hora de cierre debe ser después de la de apertura.
                </p>
              ) : null}
              {impact.affected.length ? (
                <Alert
                  kind="w"
                  title={
                    draft.open
                      ? `${plural(impact.affected.length, 'pedido queda', 'pedidos quedan')} fuera de este horario`
                      : `Tienes ${plural(impact.affected.length, 'pedido', 'pedidos')} para ese día`
                  }
                >
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>
                    <li>
                      No se cancelan solos: seguirán en tu lista de pedidos.
                    </li>
                    {impact.pending ? (
                      <li>
                        {plural(impact.pending, 'está pendiente', 'están pendientes')}:
                        recházalos desde Pedidos o vencerán en 24 horas.
                      </li>
                    ) : null}
                    {impact.accepted ? (
                      <li>
                        {plural(impact.accepted, 'ya está aceptado', 'ya están aceptados')}:
                        avisa a esos clientes por WhatsApp para cambiar la fecha o
                        cancelar.
                      </li>
                    ) : null}
                    <li>
                      {draft.open
                        ? 'Los nuevos clientes solo podrán pedir dentro del horario especial.'
                        : 'Nadie más podrá pedir para ese día.'}
                    </li>
                  </ul>
                </Alert>
              ) : !draft.open ? (
                <Alert kind="i" title="No tienes pedidos para ese día">
                  Al cerrarlo, nadie podrá pedir para esa fecha.
                </Alert>
              ) : null}
            </>
          ) : (
            <p className="hint">
              <Icon name="info" />
              Elige el día en el calendario.
            </p>
          )}
        </Sheet>
      ) : null}
    </div>
  );
}
