import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Art } from '../../components/Art';
import { Header, TabBar } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Empty, Sheet } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { bs, fromPrice } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import type { Product } from '../../types';

function kindLong(product: Product) {
  const days = `${product.leadDays} ${
    product.leadDays === 1 ? 'día' : 'días'
  }`;
  return product.ready
    ? `Listo: ${product.dailyStock} por día · Encargo: ${days}`
    : `Solo por encargo · ${days}`;
}

export function SellerCatalog() {
  const { toast } = useToast();
  const { data, loading, error, reload, retrying } = useFetch('/businesses/mine');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Producto que se pidió eliminar; se borra solo al confirmar.
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const business = data?.business;
  const products: Product[] = data?.products || [];
  const selected = products.find((product) => product.id === selectedId) || null;
  const toDelete = products.find((product) => product.id === confirmId) || null;

  const groups = useMemo(() => {
    const order = [
      ...(business?.categories || []),
      ...products.map((product) => product.category),
    ];
    const seen: string[] = [];
    order.forEach((category) => {
      if (category && !seen.includes(category)) seen.push(category);
    });
    return seen
      .map((category) => ({
        category,
        items: products.filter((product) => product.category === category),
      }))
      .filter((group) => group.items.length);
  }, [business?.categories, products]);

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/products/${toDelete.id}`, { method: 'DELETE' });
      setConfirmId(null);
      setSelectedId(null);
      reload();
      toast(`Eliminaste ${toDelete.name}`);
    } catch (err: any) {
      toast(err.message || 'No pudimos eliminar el producto.', { kind: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="scr">
        <Header title="Catálogo" big back={false} />
        <div className="content">
          <div className="sk" style={{ height: 22, width: '45%' }} />
          <div className="sk" style={{ height: 72 }} />
          <div className="sk" style={{ height: 72 }} />
        </div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="scr">
        <Header title="Catálogo" big back={false} />
        <div className="content">
          <Empty
            icon="wifi"
            title="No pudimos cargar tu catálogo"
            text={error?.message || 'Revisa tu conexión e inténtalo otra vez.'}
            onRetry={reload}
            retrying={retrying}
          />
        </div>
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="scr">
        <Header title="Catálogo" big back={false} />
        <div className="content">
          <Empty
            icon="box"
            title="Agrega tu primer producto"
            text="Tu catálogo está vacío. Los clientes solo pueden pedirte lo que agregues aquí."
          >
            <ol
              className="muted"
              style={{ textAlign: 'left', margin: 0, paddingLeft: 22, display: 'grid', gap: 4 }}
            >
              <li>Toca “Agregar mi primer producto”.</li>
              <li>Escribe el nombre, el precio y elige una ilustración.</li>
              <li>Indica si lo tienes listo o si es por encargo, y guarda.</li>
            </ol>
            <Link className="btn btn-p" to="/vendedor/catalogo/nuevo">
              <Icon name="plus" />
              Agregar mi primer producto
            </Link>
          </Empty>
        </div>
        <TabBar active="/vendedor/catalogo" />
      </div>
    );
  }

  return (
    <div className="scr">
      <Header title="Catálogo" big back={false} />
      <div className="content">
        {groups.map((group) => (
          <div className="stack" key={group.category}>
            <div className="between">
              <h2 className="h-sec">
                {group.category}{' '}
                <span className="muted">({group.items.length})</span>
              </h2>
              <Link
                className="ibtn add-cat"
                to={`/vendedor/catalogo/nuevo?cat=${encodeURIComponent(
                  group.category
                )}`}
                aria-label={`Agregar producto en ${group.category}`}
              >
                <Icon name="plus" />
              </Link>
            </div>
            <div className="list">
              {group.items.map((product) => (
                <button
                  type="button"
                  className="li"
                  key={product.id}
                  onClick={() => setSelectedId(product.id)}
                >
                  <span
                    className="ph"
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 10,
                      overflow: 'hidden',
                      flex: 'none',
                    }}
                  >
                    <Art kind={product.art} photo={product.photo} />
                  </span>
                  <span className="grow">
                    <b>{product.name}</b>
                    <span className="muted" style={{ display: 'block' }}>
                      {product.sizes.length > 1 ? 'Desde ' : ''}
                      {bs(fromPrice(product))} · {kindLong(product)}
                    </span>
                  </span>
                  <Icon name="chev" className="chev" />
                </button>
              ))}
            </div>
          </div>
        ))}
        <Link className="btn btn-g" to="/vendedor/catalogo/nuevo">
          <Icon name="plus" />
          Agregar producto
        </Link>
      </div>
      <TabBar active="/vendedor/catalogo" />

      {selected ? (
        <Sheet title={selected.name} onClose={() => setSelectedId(null)}>
          <div className="row" style={{ gap: 12 }}>
            <span
              className="ph"
              style={{
                width: 72,
                height: 72,
                borderRadius: 12,
                overflow: 'hidden',
                flex: 'none',
              }}
            >
              <Art kind={selected.art} photo={selected.photo} />
            </span>
            <div className="stack" style={{ gap: 2 }}>
              {selected.sizes.map((size) => (
                <span className="muted" key={size.label}>
                  {size.label}: <b style={{ color: 'var(--texto)' }}>{bs(size.price)}</b>
                </span>
              ))}
              <span className="muted">
                {selected.category} · {kindLong(selected)}
              </span>
            </div>
          </div>

          {selected.allergens.length ? (
            <div className="chips">
              {selected.allergens.map((allergen) => (
                <span className="chip" key={allergen}>
                  {allergen}
                </span>
              ))}
            </div>
          ) : null}

          <Link
            className="btn btn-p"
            to={`/vendedor/catalogo/${selected.id}`}
            onClick={() => setSelectedId(null)}
          >
            <Icon name="edit" />
            Editar producto
          </Link>
          <button
            type="button"
            className="btn btn-do"
            onClick={() => {
              setConfirmId(selected.id);
              setSelectedId(null);
            }}
          >
            <Icon name="trash" />
            Eliminar producto
          </button>
          <p className="hint">
            <Icon name="info" />
            <span>
              Los pedidos activos se mantienen, pero el producto ya no se podrá
              pedir.
            </span>
          </p>
        </Sheet>
      ) : null}

      {toDelete ? (
        <Sheet
          title={`¿Eliminar ${toDelete.name}?`}
          onClose={() => {
            if (!deleting) setConfirmId(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-s"
                onClick={() => setConfirmId(null)}
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-d"
                onClick={remove}
                disabled={deleting}
              >
                {deleting ? 'Eliminando…' : 'Sí, eliminar'}
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            Dejará de aparecer en tu catálogo. No se puede deshacer.
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
