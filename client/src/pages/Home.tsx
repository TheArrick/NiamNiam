import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Art } from '../components/Art';
import { BellButton, CartButton, TabBar } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { Empty } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useFetch } from '../lib/useFetch';
import { RUBROS, RUBRO_PL } from '../lib/constants';
import { todayLine } from '../lib/format';

export function Home() {
  const { user } = useAuth();
  const [rubro, setRubro] = useState('Todos');
  const { data, loading, error, reload, retrying } = useFetch(`/businesses?rubro=${encodeURIComponent(rubro)}`, [
    rubro,
  ]);
  const businesses = data?.businesses || [];

  return (
    <div className="scr">
      <header className="hdr big">
        <h1>Hola, {String(user?.name || '').split(' ')[0]}</h1>
        <BellButton />
        <CartButton />
      </header>
      <div className="content">
        <Link className="picker" to="/buscar" style={{ borderRadius: 24 }}>
          <Icon name="search" />
          <span className="ph" style={{ flex: 1 }}>
            Busca postres o negocios
          </span>
        </Link>
        <div className="chips scroll" role="radiogroup" aria-label="Rubro">
          {['Todos', ...RUBROS.filter((item) => item !== 'Otro')].map((item) => (
            <button
              type="button"
              className={`chip ${rubro === item ? 'on' : ''}`}
              key={item}
              role="radio"
              aria-checked={rubro === item}
              onClick={() => setRubro(item)}
            >
              {item === 'Todos' ? item : RUBRO_PL[item] || item}
            </button>
          ))}
        </div>
        <h2 className="h-sec">Negocios cerca de ti</h2>
        {loading ? (
          <div className="bizgrid" aria-label="Cargando negocios">
            {[0, 1, 2, 3].map((item) => (
              <div className="stack" key={item}>
                <div className="sk" style={{ aspectRatio: '4/3' }} />
                <div className="sk" style={{ height: 14, width: '80%' }} />
                <div className="sk" style={{ height: 12, width: '55%' }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <Empty
            icon="wifi"
            title="No pudimos cargar los negocios"
            text={error.message || 'Revisa tu conexión e inténtalo otra vez.'}
            onRetry={reload}
            retrying={retrying}
          />
        ) : businesses.length === 0 ? (
          <Empty
            icon="store"
            title={`Aún no hay ${
              rubro === 'Todos'
                ? 'negocios'
                : (RUBRO_PL[rubro] || rubro).toLowerCase()
            } cerca de ti`}
            text="Estamos sumando negocios nuevos. Mientras tanto, mira las otras categorías."
          >
            <button className="btn btn-s" onClick={() => setRubro('Todos')}>
              Ver todos
            </button>
          </Empty>
        ) : (
          <div className="bizgrid">
            {businesses.map((business: any) => {
              const line = todayLine(business);
              return (
                <Link className="bizcard" to={`/negocio/${business.id}`} key={business.id}>
                  <div className="ph">
                    <Art kind={business.art} photo={business.photo} />
                  </div>
                  <b>{business.name}</b>
                  <span className="muted">
                    {business.rubro} · {String(business.distanceKm).replace('.', ',')} km
                  </span>
                  <span className={`tag ${line.className}`} style={{ alignSelf: 'flex-start' }}>
                    {line.text}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <TabBar active="/" />
    </div>
  );
}
