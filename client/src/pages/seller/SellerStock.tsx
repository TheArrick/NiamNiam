import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Art } from '../../components/Art';
import { Header, TabBar } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Empty, Stepper } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { DOW, addDays, dayOf, diffDays, fdl, hoursOn } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import type { Product } from '../../types';

// Pedidos que ocupan stock de su día (los rechazados, cancelados y vencidos lo liberan).
const USES_STOCK = ['pendiente', 'aceptado', 'listo', 'entregado'];

/** Un producto listo que también es por encargo, desde su anticipación ya no gasta stock. */
const usesStockOn = (product: Product, iso: string) =>
  product.ready && (!product.madeToOrder || diffDays(iso) < product.leadDays);

/** Stock del vendedor por día: cuánto preparó, cuánto ya pidieron y cuánto queda. */
export function SellerStock() {
  const { toast } = useToast();
  const mine = useFetch('/businesses/mine');
  const incoming = useFetch('/orders');
  const business = mine.data?.business;
  const orders = incoming.data?.orders || [];

  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => setProducts(mine.data?.products || []), [mine.data]);
  const [day, setDay] = useState(addDays(0));

  if (mine.loading || incoming.loading) {
    return (
      <div className="scr">
        <Header title="Stock" big back={false} />
        <div className="content">
          <div className="sk" style={{ height: 70 }} />
          <div className="sk" style={{ height: 90 }} />
          <div className="sk" style={{ height: 76 }} />
          <div className="sk" style={{ height: 76 }} />
        </div>
        <TabBar active="/vendedor/stock" />
      </div>
    );
  }

  if (mine.error || incoming.error || !business) {
    return (
      <div className="scr">
        <Header title="Stock" big back={false} />
        <div className="content">
          <Empty
            icon="wifi"
            title="No pudimos cargar tu stock"
            text={(mine.error || incoming.error)?.message || 'Revisa tu conexión e inténtalo otra vez.'}
            onRetry={() => {
              // Solo se recarga lo que falló, para no tapar la pantalla de error.
              if (mine.error) mine.reload();
              if (incoming.error) incoming.reload();
              if (!mine.error && !incoming.error) mine.reload();
            }}
            retrying={mine.retrying || incoming.retrying}
          />
        </div>
        <TabBar active="/vendedor/stock" />
      </div>
    );
  }

  const ready = products.filter((p) => p.ready);
  const toOrder = products.filter((p) => !p.ready).length;

  if (!products.length) {
    return (
      <div className="scr">
        <Header title="Stock" big back={false} />
        <div className="content">
          <Empty icon="stock" title="Aún no tienes productos" text="Agrega productos a tu catálogo para manejar su stock por día.">
            <Link className="btn btn-p" to="/vendedor/catalogo/nuevo">
              Agregar producto
            </Link>
          </Empty>
        </div>
        <TabBar active="/vendedor/stock" />
      </div>
    );
  }

  const open = hoursOn(business, day);
  const totalOf = (p: Product) => p.stockByDay?.[day] ?? p.dailyStock;
  const reservedOf = (p: Product) =>
    usesStockOn(p, day)
      ? orders
          .filter((o: any) => o.date === day && USES_STOCK.includes(o.status))
          .flatMap((o: any) => o.items)
          .filter((item: any) => item.product === p.id)
          .reduce((sum: number, item: any) => sum + item.qty, 0)
      : 0;

  /** Guarda el stock de ese día; si falla, vuelve al valor anterior y lo avisa. */
  const setStock = async (product: Product, value: number, message?: string) => {
    const stockByDay = { ...(product.stockByDay || {}), [day]: value };
    const previous = products;
    setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, stockByDay } : p)));
    try {
      await api(`/products/${product.id}`, { method: 'PATCH', body: { stockByDay } });
      if (message) toast(message);
    } catch (err: any) {
      setProducts(previous);
      toast(err.message || 'No pudimos guardar el stock.', { kind: 'error' });
    }
  };

  const categories = [...new Set(ready.map((p) => p.category))];

  return (
    <div className="scr">
      <Header title="Stock" big back={false} />
      <div className="content">
        <div className="daystrip" role="radiogroup" aria-label="Día">
          {Array.from({ length: 14 }, (_, i) => addDays(i)).map((iso) => {
            const closed = !hoursOn(business, iso);
            return (
              <button
                type="button"
                key={iso}
                className={`dayc ${iso === day ? 'on' : ''} ${closed ? 'closed' : ''}`}
                role="radio"
                aria-checked={iso === day}
                aria-label={`${fdl(iso)}${closed ? ', cerrado' : ''}`}
                onClick={() => setDay(iso)}
              >
                <small>{diffDays(iso) === 0 ? 'Hoy' : DOW[dayOf(iso).getDay()]}</small>
                <b>{dayOf(iso).getDate()}</b>
                <i />
              </button>
            );
          })}
        </div>

        <div className="card stack">
          <div className="between">
            <b>{fdl(day)}</b>
            {!open ? <span className="tag tag-rej">Cerrado</span> : null}
          </div>
          {open ? (
            <p className="hint">
              Cada pedido descuenta del stock de su día. Si vendes algo en tienda, baja el número o márcalo como agotado.
            </p>
          ) : (
            <p className="hint">
              <span>
                Según tu horario no atiendes este día, así que los clientes no pueden elegirlo.{' '}
                <Link className="link" to="/vendedor/horario">
                  Cambiar horario
                </Link>
              </span>
            </p>
          )}
        </div>

        {open && ready.length ? <h2 className="h-sec" style={{ fontSize: 16 }}>Productos listos</h2> : null}
        {open
          ? categories.map((category) => (
              <div className="stack" key={category}>
                <p className="lbl">{category}</p>
                <div className="list">
                  {ready
                    .filter((p) => p.category === category)
                    .map((p) => {
                      const total = totalOf(p);
                      const reserved = reservedOf(p);
                      const left = Math.max(0, total - reserved);
                      return (
                        <div className="stock-row" key={p.id}>
                          <div className="ph">
                            <Art kind={p.art} photo={p.photo} />
                          </div>
                          <div className="grow stack" style={{ gap: 2 }}>
                            <b style={{ fontSize: 15 }}>{p.name}</b>
                            <span className="muted">
                              Pedidos: {reserved} ·{' '}
                              {left === 0 ? (
                                <span className="tag tag-warn">Agotado</span>
                              ) : (
                                <>
                                  Quedan <b style={{ color: 'var(--texto)' }}>{left}</b>
                                </>
                              )}
                            </span>
                            <button
                              type="button"
                              className="link"
                              style={{ alignSelf: 'flex-start', fontSize: 14 }}
                              onClick={() =>
                                left === 0
                                  ? setStock(p, Math.max(p.dailyStock, reserved + 1), `${p.name} vuelve a estar disponible`)
                                  : setStock(p, reserved, `Marcaste ${p.name} como agotado`)
                              }
                            >
                              {left === 0 ? 'Volver a habilitar' : 'Marcar agotado'}
                            </button>
                          </div>
                          <Stepper
                            small
                            value={total}
                            min={reserved}
                            max={300}
                            label={`Stock de ${p.name}`}
                            onChange={(value: number) => setStock(p, value)}
                          />
                        </div>
                      );
                    })}
                </div>
              </div>
            ))
          : null}
        {open && toOrder ? (
          <p className="hint">
            <Icon name="info" />
            <span>
              Tus {toOrder} productos por encargo no llevan stock: solo piden anticipación, y tú decides si aceptas cada
              pedido.
            </span>
          </p>
        ) : null}
      </div>
      <TabBar active="/vendedor/stock" />
    </div>
  );
}
