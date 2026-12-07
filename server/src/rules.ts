// Reglas del negocio para elegir fecha y hora (las mismas del prototipo).

const pad = (n: number) => String(n).padStart(2, '0');
const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DOWL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const PREP_MIN = 30; // minutos mínimos para tener listo un pedido de hoy
export const EXPIRE_H = 24; // horas que tiene el negocio para responder
export const ACTIVE = ['pendiente', 'aceptado', 'listo'];
const USES_STOCK = [...ACTIVE, 'entregado'];

/* ---------- fechas ("2026-12-09") y horas ("16:30") ---------- */
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export function addDays(n: number, from = isoOf(new Date())) {
  const d = dayOf(from);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}
export const diffDays = (iso: string) => Math.round((dayOf(iso).getTime() - dayOf(isoOf(new Date())).getTime()) / 864e5);
const nowHM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const fromMin = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
function fd(iso: string) {
  const n = diffDays(iso);
  const d = dayOf(iso);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  return `${DOW[d.getDay()]} ${d.getDate()} de ${MON[d.getMonth()]}.`.toLowerCase();
}

/* ---------- horario ---------- */
export function hoursOn(business, iso: string): string[] | null {
  const special = (business.exceptions || []).find((e) => e.date === iso);
  if (special) return special.closed ? null : special.hours;
  return business.week?.[String(dayOf(iso).getDay())] ?? null;
}

export function slotsFor(business, iso: string) {
  const hours = hoursOn(business, iso);
  if (!hours) return [];
  let start = toMin(hours[0]);
  if (diffDays(iso) === 0) start = Math.max(start, Math.ceil((toMin(nowHM()) + PREP_MIN) / 30) * 30);
  const out: string[] = [];
  for (let m = start; m <= toMin(hours[1]) - 30; m += 30) out.push(fromMin(m));
  return out;
}

/* ---------- stock ----------
   Un producto "listo" tiene unidades por día. Si además es "por encargo", a partir
   de sus días de anticipación se prepara a pedido y no gasta stock. */
export function usesStock(product, iso: string) {
  if (!product.ready) return false;
  return !product.madeToOrder || diffDays(iso) < product.leadDays;
}
const sameId = (a, b) => String(a?._id || a) === String(b?._id || b);

export function available(product, iso: string, orders: any[]) {
  const total = product.stockByDay?.[iso] ?? product.dailyStock ?? 0;
  const reserved = orders
    .filter((o) => o.date === iso && USES_STOCK.includes(o.status))
    .flatMap((o) => o.items)
    .filter((item) => sameId(item.product, product))
    .reduce((sum, item) => sum + item.qty, 0);
  return Math.max(0, total - reserved);
}

/** null si el día sirve para estos productos; si no, el motivo para mostrar. */
export function dayCheck(business, iso: string, items: { product: any; qty: number }[], orders: any[]) {
  const n = diffDays(iso);
  if (n < 0) return 'Ese día ya pasó.';

  const onlyToOrder = items.filter(({ product }) => !product.ready && product.madeToOrder);
  const need = Math.max(0, ...onlyToOrder.map(({ product }) => product.leadDays || 0));
  if (n < need) {
    const name = onlyToOrder.find(({ product }) => product.leadDays === need)?.product.name;
    return `${name} se pide con ${need} ${need === 1 ? 'día' : 'días'} de anticipación. Elige desde el ${fd(addDays(need))}`;
  }

  const hours = hoursOn(business, iso);
  if (!hours) {
    const special = (business.exceptions || []).some((e) => e.date === iso);
    return special ? `${business.name} no atiende ese día.` : `${business.name} no atiende los ${DOWL[dayOf(iso).getDay()]}.`;
  }
  if (!slotsFor(business, iso).length) return `Hoy ${business.name} ya no tiene horarios disponibles.`;

  for (const { product, qty } of items) {
    if (!usesStock(product, iso)) continue;
    const wanted = items.filter((i) => sameId(i.product, product)).reduce((s, i) => s + i.qty, 0) || qty;
    const left = available(product, iso, orders);
    if (left < wanted) {
      const more = product.madeToOrder ? ` Por encargo puedes pedirlo desde el ${fd(addDays(product.leadDays))}.` : '';
      return (left === 0 ? `No quedan ${product.name} para ese día.` : `Para ese día solo quedan ${left} de ${product.name}.`) + more;
    }
  }
  return null;
}
