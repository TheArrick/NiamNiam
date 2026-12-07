import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Art } from '../components/Art';
import { CartButton, Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { ProductCard } from '../components/ProductCard';
import { Empty } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { CATEGORIAS } from '../lib/constants';
import { bs, fromPrice, hoursText, todayLine } from '../lib/format';
import { api } from '../lib/api';
import { canRetry, useFetch } from '../lib/useFetch';

export function BusinessPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, loading, error, reload, retrying } = useFetch(`/businesses/${id}`, [id]);
  const [availability, setAvailability] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('');

  const business = data?.business;
  const products = data?.products || [];

  useEffect(() => {
    if (!business || !products.length) {
      setAvailability(null);
      return undefined;
    }
    let alive = true;
    api(`/businesses/${business.id}/availability`, {
      method: 'POST',
      body: {
        items: products.map((product: any) => ({ product: product.id, qty: 1 })),
        days: 30,
      },
      auth: false,
    })
      .then((result) => {
        if (alive) setAvailability(result);
      })
      .catch(() => {
        if (alive) setAvailability(null);
      });
    return () => {
      alive = false;
    };
  }, [business?.id, products.length]);

  const categories = useMemo(() => {
    const list = [...CATEGORIAS, ...(business?.categories || [])];
    return [...new Set(list)].filter((category) =>
      products.some((product: any) => product.category === category)
    );
  }, [business, products]);

  const activeTab = tab || categories[0] || '';
  const query = search.trim().toLowerCase();
  const visible = query
    ? products.filter((product: any) =>
        product.name.toLowerCase().includes(query)
      )
    : products.filter((product: any) => product.category === activeTab);
  const recommended = products.filter((product: any) => product.recommended);
  const day = availability?.calendar?.[0];
  const nextDate = availability?.nextAvailable;

  return (
    <div className="scr">
      <Header title={business?.name || 'Negocio'} right={<CartButton />} />
      {loading ? (
        <div className="content">
          <div className="sk" style={{ aspectRatio: '16/7' }} />
          <div className="sk" style={{ height: 22, width: '60%' }} />
          <div className="sk" style={{ height: 16, width: '40%' }} />
        </div>
      ) : error || !business ? (
        <div className="content">
          <Empty
            icon={canRetry(error) ? 'wifi' : 'store'}
            title={canRetry(error) ? 'No pudimos cargar este negocio' : 'No encontramos este negocio'}
            text={error?.message || 'Puede que ya no esté disponible.'}
            onRetry={canRetry(error) ? reload : undefined}
            retrying={retrying}
          />
        </div>
      ) : (
        <div className="content flush">
          <div
            style={{
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              background: 'var(--blanco)',
            }}
          >
            <div className="meta">
              <Icon name="pin" />
              {business.address}
              {business.locations?.length > 1
                ? ` · y ${business.locations.length - 1} ${
                    business.locations.length === 2
                      ? 'sucursal más'
                      : 'sucursales más'
                  }`
                : ''}
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <span className={`tag ${todayLine(business).className}`}>
                {todayLine(business).text}
              </span>
              <span className="muted">{hoursText(business)}</span>
            </div>
            <div className="inp-wrap">
              <input
                className="inp"
                type="search"
                value={search}
                placeholder={`Buscar en ${business.name}`}
                style={{
                  borderRadius: 24,
                  minHeight: 44,
                  paddingLeft: 44,
                }}
                aria-label="Buscar en el negocio"
                onChange={(event) => setSearch(event.target.value)}
              />
              <span
                style={{
                  position: 'absolute',
                  left: 14,
                  top: 12,
                  color: 'var(--texto-2)',
                }}
              >
                <Icon name="search" width={20} height={20} />
              </span>
            </div>
          </div>

          {!query && recommended.length ? (
            <section
              style={{ padding: '4px 0 12px', background: 'var(--blanco)' }}
              aria-label="Recomendados"
            >
              <div className="between" style={{ padding: '0 16px 8px' }}>
                <p className="lbl">Recomendados</p>
              </div>
              <div className="carousel" style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '0 16px' }}>
                {recommended.map((product: any) => (
                  <Link
                    className="slide-card"
                    to={`/producto/${product.id}`}
                    key={product.id}
                    style={{ minWidth: 250 }}
                  >
                    <div className="ph">
                      <Art kind={product.art} photo={product.photo} />
                    </div>
                    <div className="between" style={{ padding: '10px 12px' }}>
                      <span className="stack" style={{ gap: 0, textAlign: 'left' }}>
                        <b>{product.name}</b>
                        <span className="muted">
                          {product.sizes?.length > 1 ? 'Desde ' : ''}
                          {bs(fromPrice(product))}
                        </span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {!query ? (
            <div className="tabs" role="tablist" style={{ position: 'sticky', top: 0, zIndex: 2 }}>
              {categories.map((category) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={category === activeTab}
                  className={category === activeTab ? 'on' : ''}
                  key={category}
                  onClick={() => setTab(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          ) : null}

          <div style={{ padding: 16 }} className="stack-lg">
            {query ? (
              <p className="muted">
                {visible.length} {visible.length === 1 ? 'producto' : 'productos'} para
                “{search}”
              </p>
            ) : null}
            {visible.length ? (
              <div className="pgrid">
                {visible.map((product: any) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    day={day}
                    nextDate={nextDate}
                    allergies={user?.allergies || []}
                  />
                ))}
              </div>
            ) : (
              <p className="muted">
                No hay productos con ese nombre en {business.name}.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
