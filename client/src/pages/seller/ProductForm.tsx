import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePhotoPicker } from '../../components/UploadPhoto';
import { Art } from '../../components/Art';
import { Header } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Empty, ErrorBanner, Field, Sheet, Stepper } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { ART_KINDS } from '../../lib/art';
import { ALERGENOS, CATEGORIAS } from '../../lib/constants';
import { useFetch } from '../../lib/useFetch';
import type { Product } from '../../types';

type SizeForm = { label: string; price: string };

// Si el vendedor no sube foto ni elige ilustración, usamos una según el nombre.
const ART_BY_WORD: [RegExp, string][] = [
  [/tres\s*leches/i, 'tresleches'],
  [/selva/i, 'selva'],
  [/vainilla/i, 'vainilla'],
  [/brownie/i, 'brownie'],
  [/cheese|queso/i, 'cheesecake'],
  [/cumple/i, 'bday'],
  [/alfajor|galleta/i, 'alfajor'],
  [/helado/i, 'icecream'],
  [/capuchino|cappuccino/i, 'capuchino'],
  [/caf[eé]/i, 'coffee'],
  [/jugo|licuado/i, 'juice'],
  [/empanada|salte[nñ]a/i, 'empanada'],
  [/s[aá]ndwich|sandwich/i, 'sandwich'],
  [/pizza/i, 'pizza'],
  [/hamburguesa|burger/i, 'burger'],
  [/papas/i, 'fries'],
  [/chocolate|choco/i, 'choco'],
];
const guessArt = (name: string, category: string) => {
  const text = `${name} ${category}`;
  const hit = ART_BY_WORD.find(([pattern]) => pattern.test(text));
  if (hit) return hit[1];
  return /torta/i.test(text) ? 'bday' : 'default';
};

// En celular, abrir el teclado solo tapa la lista de categorías.
const isTouch = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

const emptyForm = () => ({
  art: '',
  photo: '',
  category: '',
  name: '',
  description: '',
  sizes: [{ label: '', price: '' }] as SizeForm[],
  ready: false,
  madeToOrder: true,
  leadDays: 2,
  dailyStock: 10,
  allergens: [] as string[],
  recommended: false,
});

export function ProductForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const editing = Boolean(id);
  const { data, loading, error, reload, retrying } = useFetch('/businesses/mine');
  const business = data?.business;
  const products: Product[] = data?.products || [];
  const product = editing
    ? products.find((item) => item.id === id || item.id === String(id))
    : null;

  const [form, setForm] = useState(emptyForm);
  // Cómo empezó el formulario, para saber si el vendedor escribió algo.
  const [initial, setInitial] = useState(emptyForm);
  // A dónde ir si confirma "Salir sin guardar": atrás o al catálogo.
  const [leaveTo, setLeaveTo] = useState<null | 'back' | 'catalog'>(null);
  // Tocar el recuadro abre la galería o la cámara directamente.
  const photo = usePhotoPicker((data) => {
    setForm((previous) => ({ ...previous, photo: data }));
    setErrors((previous) => ({ ...previous, art: '' }));
  });
  const [initFor, setInitFor] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState<null | 'art' | 'category'>(null);
  const [categoryQuery, setCategoryQuery] = useState('');

  useEffect(() => {
    if (editing) {
      if (!product || initFor === product.id) return;
      const loaded = {
        art: product.art || '',
        photo: product.photo || '',
        category: product.category || '',
        name: product.name || '',
        description: product.description || '',
        sizes: product.sizes.length
          ? product.sizes.map((size) => ({
              label: size.label,
              price: String(size.price),
            }))
          : [{ label: '', price: '' }],
        ready: Boolean(product.ready),
        madeToOrder: product.madeToOrder !== false,
        leadDays: product.leadDays || 1,
        dailyStock: product.dailyStock || 10,
        allergens: [...(product.allergens || [])],
        recommended: Boolean(product.recommended),
      };
      setForm(loaded);
      setInitial(loaded);
      setInitFor(product.id);
      return;
    }
    if (initFor === '__new') return;
    const fresh = { ...emptyForm(), category: params.get('cat') || '' };
    setForm(fresh);
    setInitial(fresh);
    setInitFor('__new');
  }, [editing, product, initFor, params]);

  const sizesKey = (sizes: SizeForm[]) =>
    JSON.stringify(sizes.map((size) => [size.label.trim(), String(size.price).trim()]));
  const dirty =
    form.name.trim() !== initial.name.trim() ||
    form.description.trim() !== initial.description.trim() ||
    form.photo !== initial.photo ||
    form.art !== initial.art ||
    sizesKey(form.sizes) !== sizesKey(initial.sizes);

  const goAway = (to: 'back' | 'catalog') => {
    if (to === 'back') navigate(-1);
    else navigate('/vendedor/catalogo');
  };
  // Flecha de volver y "Cancelar": si escribió algo, pregunta antes de salir.
  const leave = (to: 'back' | 'catalog') => {
    if (dirty && !saving) setLeaveTo(to);
    else goAway(to);
  };

  const categories = useMemo(() => {
    const list = [
      ...(business?.categories || []),
      ...CATEGORIAS,
      form.category,
    ].filter(Boolean);
    return [...new Set(list)];
  }, [business?.categories, form.category]);

  const filteredCategories = categories.filter((category) =>
    category.toLowerCase().includes(categoryQuery.trim().toLowerCase())
  );
  const canCreate =
    categoryQuery.trim().length > 0 &&
    !categories.some(
      (category) =>
        category.toLowerCase() === categoryQuery.trim().toLowerCase()
    );

  const set = (key: string, value: any) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: '' }));
  };

  const setSize = (index: number, key: keyof SizeForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      sizes: previous.sizes.map((size, position) =>
        position === index ? { ...size, [key]: value } : size
      ),
    }));
    setErrors((previous) => ({
      ...previous,
      [`size-${index}`]: '',
      [`price-${index}`]: '',
    }));
  };

  const addSize = () => {
    if (form.sizes.length >= 4) return;
    setForm((previous) => ({
      ...previous,
      sizes: [...previous.sizes, { label: '', price: '' }],
    }));
  };

  const removeSize = (index: number) => {
    setForm((previous) => ({
      ...previous,
      sizes: previous.sizes.filter((_, position) => position !== index),
    }));
  };

  const toggleAllergen = (allergen: string) => {
    setForm((previous) => ({
      ...previous,
      allergens: previous.allergens.includes(allergen)
        ? previous.allergens.filter((item) => item !== allergen)
        : [...previous.allergens, allergen],
    }));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.category.trim()) {
      next.category = 'Elige una categoría de la lista o crea una nueva, por ejemplo Tortas.';
    }
    if (!form.name.trim()) next.name = 'Escribe el nombre del producto, por ejemplo Torta de vainilla.';
    if (!form.sizes.length) {
      next.sizes = 'Agrega al menos un tamaño con su precio, por ejemplo Mediana · Bs 90.';
    }
    form.sizes.forEach((size, index) => {
      // Con un solo tamaño el nombre es opcional: se guarda como "Unidad".
      if (!size.label.trim() && form.sizes.length > 1) {
        next[`size-${index}`] = 'Escribe el tamaño, por ejemplo Mediana o Unidad.';
      }
      const price = Number(size.price);
      if (size.price === '' || !Number.isFinite(price) || price < 0) {
        next[`price-${index}`] = 'Escribe el precio en Bs, por ejemplo 90.';
      }
    });
    if (form.madeToOrder && form.leadDays < 1) {
      next.leadDays = 'Pon al menos 1 día de anticipación con el botón +.';
    }
    if (form.ready && form.dailyStock < 1) {
      next.dailyStock = 'Pon cuántas unidades tienes listas por día (al menos 1) con el botón +.';
    }
    return next;
  };

  // Lo que se desplaza es .content, no la ventana: llevamos a la vista el
  // primer campo con error para que el vendedor vea qué falta.
  const scrollToFirstError = () => {
    requestAnimationFrame(() => {
      const target = document.querySelector('.scr .content .alert-e, .scr .content .field.err');
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const save = async () => {
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) {
      scrollToFirstError();
      return;
    }
    const payload = {
      art: form.photo ? form.art || 'default' : form.art || guessArt(form.name, form.category),
      photo: form.photo,
      category: form.category.trim(),
      name: form.name.trim(),
      description: form.description.trim(),
      sizes: form.sizes.map((size) => ({
        label: size.label.trim() || 'Unidad',
        price: Number(size.price),
      })),
      ready: form.ready,
      madeToOrder: form.madeToOrder,
      leadDays: form.leadDays,
      dailyStock: form.ready ? form.dailyStock : 0,
      allergens: form.allergens,
      recommended: form.recommended,
    };
    setSaving(true);
    try {
      if (editing) {
        await api(`/products/${id}`, { method: 'PATCH', body: payload });
        toast(`Guardaste los cambios de ${payload.name}`);
      } else {
        await api('/products', { method: 'POST', body: payload });
        toast(`Agregaste ${payload.name} a tu catálogo`);
      }
      navigate('/vendedor/catalogo');
    } catch (err: any) {
      setErrors({ form: err.message || 'No pudimos guardar el producto.' });
      scrollToFirstError();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="scr">
        <Header title={editing ? 'Editar producto' : 'Agregar producto'} />
        <div className="content">
          <div className="sk" style={{ height: 96 }} />
          <div className="sk" style={{ height: 44 }} />
          <div className="sk" style={{ height: 44 }} />
          <div className="sk" style={{ height: 120 }} />
        </div>
      </div>
    );
  }

  if (error || !business || (editing && !product)) {
    return (
      <div className="scr">
        <Header title={editing ? 'Editar producto' : 'Agregar producto'} />
        <div className="content">
          <Empty
            icon={error ? 'wifi' : 'box'}
            title={error ? 'No pudimos cargar el producto' : 'Producto no encontrado'}
            text={
              error?.message ||
              'Puede que lo hayas eliminado o que no pertenezca a tu negocio.'
            }
            onRetry={error ? reload : undefined}
            retrying={retrying}
          >
            <button
              type="button"
              className="btn btn-p"
              onClick={() => navigate('/vendedor/catalogo')}
            >
              Volver al catálogo
            </button>
          </Empty>
        </div>
      </div>
    );
  }

  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <div className="scr">
      <Header
        title={editing ? 'Editar producto' : 'Agregar producto'}
        onBack={() => leave('back')}
      />
      <div className="content">
        {errorCount ? (
          <ErrorBanner
            error={
              errors.form ||
              `Faltan ${errorCount} ${
                errorCount === 1 ? 'dato' : 'datos'
              } obligatorios. Revisa los campos marcados.`
            }
          />
        ) : null}

        <Field label="Foto del producto" optional error={errors.art}>
          <div className="row" style={{ gap: 14 }}>
            <button
              type="button"
              className="ph photo-tile"
              onClick={photo.open}
              disabled={photo.busy}
              aria-busy={photo.busy}
              style={{
                width: 96,
                height: 96,
                borderRadius: 12,
                overflow: 'hidden',
                border: `2px dashed ${
                  errors.art ? 'var(--error)' : 'var(--borde-fuerte)'
                }`,
                background: 'var(--blanco)',
                display: 'grid',
                placeItems: 'center',
                padding: 0,
                flex: 'none',
              }}
              aria-label={form.photo ? 'Cambiar foto' : 'Subir foto'}
            >
              {photo.busy ? (
                <span className="spinner" aria-label="Preparando foto" />
              ) : form.art || form.photo ? (
                <Art kind={form.art} photo={form.photo} />
              ) : (
                <span
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    fontSize: 14,
                    fontWeight: 600,
                    color: 'var(--texto-2)',
                    gap: 4,
                  }}
                >
                  <Icon name="camera" />
                  Subir foto
                </span>
              )}
            </button>
            <div className="stack" style={{ gap: 6 }}>
              <p className="muted">
                {form.photo
                  ? 'Toca la foto para cambiarla.'
                  : 'Toca el recuadro para subir una foto; si no, usaremos una ilustración.'}
              </p>
              <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet('art')}>
                {form.photo ? 'Quitar foto o usar una ilustración' : 'O usa una ilustración'}
              </button>
            </div>
            {photo.input}
          </div>
        </Field>

        <Field
          label="Categoría (ej.: Tortas, Sabores, Postres)"
          error={errors.category}
          hint="Si no está la que necesitas, puedes crearla."
        >
          <button
            type="button"
            className="picker"
            onClick={() => {
              setCategoryQuery('');
              setSheet('category');
            }}
            aria-haspopup="dialog"
          >
            {form.category ? (
              <span>{form.category}</span>
            ) : (
              <span className="ph">Busca o elige una categoría</span>
            )}
            <Icon name="search" />
          </button>
        </Field>

        <Field label="Nombre del producto" htmlFor="pname" error={errors.name}>
          <input
            className={`inp ${errors.name ? 'bad' : ''}`}
            id="pname"
            maxLength={40}
            value={form.name}
            placeholder="Ej. Torta de vainilla"
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>

        <Field
          label="Descripción"
          optional
          htmlFor="pdesc"
          hint={`${form.description.length}/120`}
        >
          <textarea
            className="inp"
            id="pdesc"
            maxLength={120}
            value={form.description}
            placeholder="Ingredientes, relleno, cobertura"
            onChange={(event) => set('description', event.target.value)}
          />
        </Field>

        <div className="field">
          <span className="flabel">Tamaños y precios</span>
          {form.sizes.map((size, index) => (
            <div
              className="grid2"
              style={{
                gridTemplateColumns: '1fr 110px auto',
                alignItems: 'start',
              }}
              key={index}
            >
              <div className={`field ${errors[`size-${index}`] ? 'err' : ''}`}>
                <input
                  className="inp"
                  placeholder={
                    index
                      ? 'Ej. Grande'
                      : form.sizes.length > 1
                      ? 'Ej. Mediana'
                      : 'Tamaño (opcional)'
                  }
                  value={size.label}
                  aria-label={`Tamaño ${index + 1}`}
                  onChange={(event) =>
                    setSize(index, 'label', event.target.value)
                  }
                />
                {errors[`size-${index}`] ? (
                  <p className="ferr">
                    <Icon name="alert" />
                    {errors[`size-${index}`]}
                  </p>
                ) : null}
              </div>
              <div className={`field ${errors[`price-${index}`] ? 'err' : ''}`}>
                <div style={{ position: 'relative' }}>
                  <span
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: 13,
                      color: 'var(--texto-2)',
                      fontWeight: 600,
                    }}
                  >
                    Bs
                  </span>
                  <input
                    className="inp"
                    inputMode="numeric"
                    placeholder="0"
                    value={size.price}
                    style={{ paddingLeft: 40, paddingRight: 12 }}
                    aria-label={`Precio del tamaño ${index + 1}`}
                    onChange={(event) =>
                      setSize(
                        index,
                        'price',
                        event.target.value.replace(/[^\d.]/g, '')
                      )
                    }
                  />
                </div>
                {errors[`price-${index}`] ? (
                  <p className="ferr">
                    <Icon name="alert" />
                    {errors[`price-${index}`]}
                  </p>
                ) : null}
              </div>
              {form.sizes.length > 1 ? (
                <button
                  type="button"
                  className="ibtn"
                  onClick={() => removeSize(index)}
                  aria-label="Quitar tamaño"
                >
                  <Icon name="trash" />
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn btn-g"
            style={{ alignSelf: 'flex-start' }}
            onClick={addSize}
            disabled={form.sizes.length >= 4}
          >
            <Icon name="plus" />
            Agregar otro tamaño
          </button>
        </div>

        <div className="card stack">
          <div className="between">
            <div>
              <b style={{ fontSize: 15 }}>Anticipación para encargos</b>
              <p className="hint">
                Todos tus productos se pueden encargar. El cliente lo pide con{' '}
                {form.leadDays}{' '}
                {form.leadDays === 1 ? 'día' : 'días'} o más.
              </p>
            </div>
            <Stepper
              value={form.leadDays}
              onChange={(value: number) => set('leadDays', value)}
              min={1}
              max={15}
              label="Días de anticipación"
            />
          </div>
          <hr className="sep" />
          <label className="between" style={{ cursor: 'pointer' }}>
            <span>
              <b style={{ fontSize: 15 }}>También lo tengo listo en tienda</b>
              <span className="hint" style={{ display: 'block' }}>
                Para vender el mismo día, con unidades por día
              </span>
            </span>
            <span className="switch">
              <input
                type="checkbox"
                checked={form.ready}
                aria-label="También lo tengo listo en tienda"
                onChange={(event) => set('ready', event.target.checked)}
              />
              <span />
            </span>
          </label>
          {form.ready ? (
            <div className="between">
              <div>
                <b style={{ fontSize: 15 }}>Unidades listas por día</b>
                <p className="hint">Lo cambias por fecha en Stock.</p>
              </div>
              <Stepper
                value={form.dailyStock}
                onChange={(value: number) => set('dailyStock', value)}
                min={1}
                max={200}
                label="Unidades por día"
              />
            </div>
          ) : null}
        </div>

        <div className="field">
          <span className="flabel">
            Alérgenos que contiene{' '}
            <span className="opt">(se muestran sobre la foto)</span>
          </span>
          <div className="chips">
            {ALERGENOS.map((allergen) => {
              const active = form.allergens.includes(allergen);
              return (
                <button
                  type="button"
                  className={`chip ${active ? 'on' : ''}`}
                  aria-pressed={active}
                  key={allergen}
                  onClick={() => toggleAllergen(allergen)}
                >
                  {active ? <Icon name="check" /> : null}
                  {allergen}
                </button>
              );
            })}
          </div>
        </div>

        <label className="between" style={{ cursor: 'pointer' }}>
          <span>
            <b style={{ fontSize: 15 }}>Mostrar en Recomendados</b>
            <span className="hint" style={{ display: 'block' }}>
              Aparece arriba en tu negocio
            </span>
          </span>
          <span className="switch">
            <input
              type="checkbox"
              checked={form.recommended}
              aria-label="Mostrar en Recomendados"
              onChange={(event) => set('recommended', event.target.checked)}
            />
            <span />
          </span>
        </label>
      </div>

      <div className="footer">
        <button
          type="button"
          className="btn btn-s"
          onClick={() => leave('catalog')}
        >
          Cancelar
        </button>
        <button
          type="button"
          className="btn btn-p"
          onClick={save}
          disabled={saving}
        >
          {saving
            ? 'Guardando…'
            : editing
            ? 'Guardar cambios'
            : 'Guardar producto'}
        </button>
      </div>

      {leaveTo ? (
        <Sheet
          title="¿Salir sin guardar?"
          onClose={() => setLeaveTo(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-do"
                onClick={() => {
                  const to = leaveTo;
                  setLeaveTo(null);
                  goAway(to);
                }}
              >
                Salir sin guardar
              </button>
              <button
                type="button"
                className="btn btn-p"
                onClick={() => setLeaveTo(null)}
              >
                Seguir editando
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 16 }}>
            Perderás los datos que escribiste de este producto.
          </p>
        </Sheet>
      ) : null}

      {sheet === 'art' ? (
        <Sheet title="Ilustraciones" onClose={() => setSheet(null)}>
          <p className="muted">
            Si no tienes una foto, elige la ilustración que mejor represente tu producto.
          </p>
          {form.photo ? (
            <button
              type="button"
              className="btn btn-g"
              onClick={() => {
                set('photo', '');
                setSheet(null);
              }}
            >
              <Icon name="trash" />
              Quitar foto y usar ilustración
            </button>
          ) : null}
          <p className="lbl">Ilustraciones</p>
          <div className="art-picker">
            {ART_KINDS.map((kind) => (
              <button
                type="button"
                className={`art-opt ${!form.photo && form.art === kind ? 'on' : ''}`}
                key={kind}
                onClick={() => {
                  set('art', kind);
                  set('photo', '');
                  setSheet(null);
                }}
                aria-label={`Foto ${kind}`}
                aria-pressed={!form.photo && form.art === kind}
              >
                <Art kind={kind} />
                {!form.photo && form.art === kind ? (
                  <span className="art-check">
                    <Icon name="check" />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}

      {sheet === 'category' ? (
        <Sheet title="Categoría" onClose={() => setSheet(null)}>
          <input
            className="inp"
            autoFocus={!isTouch()}
            placeholder="Busca o crea una categoría"
            value={categoryQuery}
            onChange={(event) => setCategoryQuery(event.target.value)}
          />
          {!categoryQuery.trim() ? (
            <p className="hint">
              <Icon name="plus" />
              ¿No está? Escribe el nombre arriba, por ejemplo Sabores, y toca Crear.
            </p>
          ) : null}
          {canCreate ? (
            <button
              type="button"
              className="btn btn-s"
              onClick={() => {
                set('category', categoryQuery.trim());
                setSheet(null);
              }}
            >
              <Icon name="plus" />
              Crear “{categoryQuery.trim()}”
            </button>
          ) : null}
          <div className="list">
            {filteredCategories.map((category) => (
              <button
                type="button"
                className="li"
                key={category}
                onClick={() => {
                  set('category', category);
                  setSheet(null);
                }}
              >
                <span className="grow">{category}</span>
                {form.category === category ? (
                  <Icon name="check" className="chev li-check" />
                ) : (
                  <Icon name="chev" className="chev" />
                )}
              </button>
            ))}
            {!filteredCategories.length && !canCreate ? (
              <p className="muted">No encontramos esa categoría.</p>
            ) : null}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
