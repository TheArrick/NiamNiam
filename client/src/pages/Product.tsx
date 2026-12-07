import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Art } from '../components/Art';
import { CartButton, Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { AllergenBadges, stockInfo } from '../components/ProductCard';
import { Alert, Empty, Field, Sheet, Stepper } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { bs, fd } from '../lib/format';
import { canRetry, useFetch } from '../lib/useFetch';

export function ProductPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload, retrying } = useFetch(`/products/${id}`, [id]);
  const product = data?.product;
  const business = product?.business;
  const [sizeIndex, setSizeIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [availability, setAvailability] = useState<any>(null);
  const [conflict, setConflict] = useState(false);
  const [allergyWarn, setAllergyWarn] = useState(false);

  useEffect(() => {
    setSizeIndex(0);
    setQty(1);
    setNote('');
  }, [id]);

  useEffect(() => {
    if (!product) {
      setAvailability(null);
      return undefined;
    }
    let alive = true;
    api(`/businesses/${business.id}/availability`, {
      method: 'POST',
      body: { items: [{ product: product.id, qty: 1 }], days: 60 },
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
  }, [product?.id, business?.id]);

  if (loading) {
    return (
      <div className="scr">
        <Header title="Producto" right={<CartButton />} />
        <div className="content">
          <div className="sk" style={{ aspectRatio: '16/10', borderRadius: 14 }} />
          <div className="sk" style={{ height: 24, width: '60%' }} />
          <div className="sk" style={{ height: 16, width: '90%' }} />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="scr">
        <Header title="Producto" right={<CartButton />} />
        <div className="content">
          <Empty
            icon={canRetry(error) ? 'wifi' : 'box'}
            title={canRetry(error) ? 'No pudimos cargar este producto' : 'No encontramos este producto'}
            text={error?.message || 'Puede que ya no esté disponible.'}
            onRetry={canRetry(error) ? reload : undefined}
            retrying={retrying}
          />
        </div>
      </div>
    );
  }

  const size = product.sizes[sizeIndex] || product.sizes[0];
  const day = availability?.calendar?.[0];
  const nextDate = availability?.nextAvailable;
  const stock = stockInfo(product, day, nextDate);
  const mine = (product.allergens || []).filter((allergen: string) =>
    (user?.allergies || []).includes(allergen)
  );

  const add = (skipAllergy = false) => {
    if (mine.length && !skipAllergy) {
      setAllergyWarn(true);
      return;
    }
    const result = addItem({
      business,
      product,
      size,
      qty,
      note: note.trim(),
      replace: false,
    });
    if (result?.conflict) {
      setConflict(true);
      return;
    }
    toast(`Agregaste ${qty > 1 ? `${qty} × ` : ''}${product.name} al carrito`, {
      action: { label: 'Ver carrito', fn: () => navigate('/carrito') },
    });
  };

  return (
    <div className="scr">
      <Header title={product.name} right={<CartButton />} />
      <div className="content">
        <div className="hero">
          <Art kind={product.art} photo={product.photo} />
          <AllergenBadges product={product} allergies={user?.allergies || []} />
        </div>
        {mine.length ? (
          <Alert kind="e" title={`Contiene ${mine.join(' y ').toLowerCase()}`}>
            Lo marcaste en tus alergias. Si tienes dudas, consulta al negocio antes de
            pedir.
          </Alert>
        ) : null}
        <div className="stack">
          <h2 className="h-tit">{product.name}</h2>
          <Link
            className="link"
            style={{ alignSelf: 'flex-start', fontSize: 15 }}
            to={`/negocio/${business.id}`}
          >
            {business.name}
          </Link>
          <p style={{ margin: 0 }}>{product.description}</p>
        </div>
        <div className="soft stack">
          <div className="meta">
            <Icon name="store" />
            <span>
              <b style={{ color: 'var(--texto)' }}>{stock.text}</b>
            </span>
          </div>
          {!product.ready && nextDate ? (
            <div className="meta">
              <Icon name="cal" />
              <span>
                Primera fecha disponible:{' '}
                <b style={{ color: 'var(--texto)' }}>{fd(nextDate)}</b>
              </span>
            </div>
          ) : null}
          {product.allergens?.length && !mine.length ? (
            <div className="meta">
              <Icon name="alert" />
              <span>Contiene: {product.allergens.join(', ').toLowerCase()}</span>
            </div>
          ) : null}
        </div>

        {product.sizes.length > 1 ? (
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend
              style={{
                font: '600 14px/20px var(--f)',
                marginBottom: 6,
              }}
            >
              Tamaño
            </legend>
            <div className="opt-list">
              {product.sizes.map((item: any, index: number) => (
                <label
                  className={`opt ${sizeIndex === index ? 'sel' : ''}`}
                  key={`${item.label}-${index}`}
                >
                  <input
                    type="radio"
                    name="size"
                    value={index}
                    checked={sizeIndex === index}
                    onChange={() => setSizeIndex(index)}
                  />
                  <span className="grow">{item.label}</span>
                  <b className="num">{bs(item.price)}</b>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <div className="between">
            <span className="muted">{size?.label}</span>
            <b className="num">{bs(size?.price || 0)}</b>
          </div>
        )}

        <Field
          label="Nota para el vendedor"
          optional
          htmlFor="note"
          hint={`${note.length}/80`}
        >
          <textarea
            className="inp"
            id="note"
            maxLength={80}
            value={note}
            placeholder="Ej. Escribir “Feliz cumple, Ana”"
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </div>
      <div className="footer" style={{ alignItems: 'center' }}>
        <Stepper value={qty} onChange={setQty} min={1} max={20} label="Cantidad" />
        <button
          type="button"
          className="btn btn-p"
          style={{ flex: 1 }}
          onClick={() => add()}
        >
          Agregar · {bs((size?.price || 0) * qty)}
        </button>
      </div>

      {conflict ? (
        <Sheet
          title="¿Empezar un carrito nuevo?"
          onClose={() => setConflict(false)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setConflict(false)}>
                Mantener mi carrito
              </button>
              <button
                className="btn btn-p"
                onClick={() => {
                  addItem({ business, product, size, qty, note: note.trim(), replace: true });
                  setConflict(false);
                  toast(`Agregaste ${product.name} al carrito`, {
                    action: { label: 'Ver carrito', fn: () => navigate('/carrito') },
                  });
                }}
              >
                Vaciar y agregar
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            Tu carrito tiene productos de otro negocio. Cada pedido es para un solo
            negocio. Si continúas, vaciaremos el carrito y agregaremos{' '}
            <b>{product.name}</b>.
          </p>
        </Sheet>
      ) : null}

      {allergyWarn ? (
        <Sheet
          title={`${product.name} contiene ${mine.join(' y ').toLowerCase()}`}
          onClose={() => setAllergyWarn(false)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setAllergyWarn(false)}>
                No agregar
              </button>
              <button
                className="btn btn-p"
                onClick={() => {
                  setAllergyWarn(false);
                  add(true);
                }}
              >
                Agregar igual
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            Lo marcaste en tus alergias. Si tienes dudas sobre los ingredientes,
            consulta al negocio antes de pedir.
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
