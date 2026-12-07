import { Link } from 'react-router-dom';
import { Art } from './Art';
import { Icon } from './Icon';
import { bs, fd } from '../lib/format';

export function AllergenBadges({ product, allergies = [], row = false }: any) {
  if (!product?.allergens?.length) {
    // En la grilla reservamos el espacio para que todas las fotos queden alineadas.
    return row ? <div className="alg-row" aria-hidden="true" /> : null;
  }
  return (
    <div className={row ? 'alg-row' : 'alg'} aria-label={`Contiene: ${product.allergens.join(', ')}`}>
      {product.allergens.map((allergen: string) => {
        const mine = allergies.includes(allergen);
        return (
          <span className={mine ? 'me' : ''} key={allergen}>
            {mine ? <Icon name="alert" /> : null}
            {allergen}
          </span>
        );
      })}
    </div>
  );
}

export function stockInfo(product: any, day: any, nextDate?: string | null) {
  if (!product.ready) {
    return {
      text: `Solo por encargo · ${product.leadDays} ${
        product.leadDays === 1 ? 'día' : 'días'
      } de anticipación`,
      color: 'var(--texto-2)',
      soldOut: false,
    };
  }
  const available = day?.available?.find(
    (entry: any) => String(entry.product) === String(product.id)
  );
  const left = available?.left;
  if (day?.ok && left > 0) {
    return { text: 'Disponible hoy', color: 'var(--exito)', soldOut: false };
  }
  if (left === 0) {
    return { text: 'Agotado por hoy', color: 'var(--aviso)', soldOut: true };
  }
  return {
    text: `Disponible ${nextDate ? fd(nextDate).toLowerCase() : 'pronto'}`,
    color: 'var(--texto-2)',
    soldOut: false,
  };
}

export function ProductCard({
  product,
  day,
  nextDate,
  allergies,
}: any) {
  const stock = stockInfo(product, day, nextDate);
  const price = product.sizes?.length
    ? Math.min(...product.sizes.map((size: any) => size.price))
    : 0;
  return (
    <div className="pcard">
      <Link className="main" to={`/producto/${product.id}`}>
        {/* Alérgenos encima de la foto (no sobre ella), en una fila deslizable. */}
        <AllergenBadges product={product} allergies={allergies} row />
        <div className="ph">
          <Art kind={product.art} photo={product.photo} />
          {stock.soldOut ? (
            <div className="sold-out">
              <span className="tag tag-warn">Agotado por hoy</span>
            </div>
          ) : null}
        </div>
        <span className="name">{product.name}</span>
        <span className="price num">
          {product.sizes?.length > 1 ? 'Desde ' : ''}
          {bs(price)}
        </span>
        <span className="stockline" style={{ color: stock.color }}>
          {stock.text}
        </span>
      </Link>
      <Link
        className="add-fab"
        to={`/producto/${product.id}`}
        aria-label={`Ver ${product.name} para agregarlo`}
      >
        <Icon name="plus" />
      </Link>
    </div>
  );
}
