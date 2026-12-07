import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { MapPicker } from '../components/MapPicker';
import { Alert, Empty, ErrorBanner, Field, Sheet } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { ANAMES } from '../lib/constants';
import { CBBA_CENTER, pointOf, reverseGeocode, samePoint } from '../lib/geo';
import type { LatLng } from '../lib/geo';
import { useFetch } from '../lib/useFetch';

export function AddressEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { update } = useCart();
  const { toast } = useToast();
  const seller = location.pathname.startsWith('/vendedor');
  const { data: mine, loading: loadingMine } = useFetch(
    seller ? '/businesses/mine' : null,
    [seller]
  );
  const business = mine?.business;
  const isNew = !id || id === 'nuevo';
  const list = seller ? business?.locations || [] : user?.addresses || [];
  const editing = !isNew ? list.find((item: any) => item.id === id) : null;

  const [point, setPoint] = useState<LatLng>(CBBA_CENTER);
  const [address, setAddress] = useState('');
  const [zone, setZone] = useState('');
  const [looking, setLooking] = useState(false);
  const [name, setName] = useState('');
  const [customName, setCustomName] = useState(false);
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [initial, setInitial] = useState({ point: CBBA_CENTER, name: '', reference: '' });
  const [locating, setLocating] = useState(false);
  const [locNote, setLocNote] = useState<{ kind: string; text: string } | null>(null);

  const dirty =
    !samePoint(point, initial.point) ||
    name !== initial.name ||
    reference !== initial.reference;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // La calle se escribe sola a partir del punto del mapa.
  const skipLookup = useRef(false);
  useEffect(() => {
    if (skipLookup.current) {
      // Dirección guardada: ya tiene su calle, no hace falta buscarla.
      skipLookup.current = false;
      setLooking(false);
      return undefined;
    }
    const controller = new AbortController();
    setLooking(true);
    const timer = setTimeout(async () => {
      try {
        const found = await reverseGeocode(point, controller.signal);
        setAddress(found.address || 'Punto marcado en el mapa');
        setZone(found.zone);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setAddress('Punto marcado en el mapa');
      }
      setLooking(false);
      setErrors((previous) => ({ ...previous, address: '' }));
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [point.lat, point.lng]);

  useEffect(() => {
    if (seller) {
      if (!business) return;
      if (editing) {
        const start = pointOf(editing) || CBBA_CENTER;
        skipLookup.current = Boolean(editing.address);
        setPoint(start);
        setAddress(editing.address || '');
        setZone(editing.zone || '');
        setName(editing.name || '');
        setCustomName(false);
        setReference(editing.reference || '');
        setInitial({
          point: start,
          name: editing.name || '',
          reference: editing.reference || '',
        });
      } else {
        setPoint(CBBA_CENTER);
        setName('');
        setReference('');
        setInitial({ point: CBBA_CENTER, name: '', reference: '' });
      }
      return;
    }
    if (editing) {
      const start = pointOf(editing) || CBBA_CENTER;
      skipLookup.current = Boolean(editing.address);
      setPoint(start);
      setAddress(editing.address || '');
      setZone(editing.zone || '');
      setName(editing.name || '');
      setCustomName(
        Boolean(editing.name) && !ANAMES.includes(String(editing.name))
      );
      setReference(editing.reference || '');
      setInitial({
        point: start,
        name: editing.name || '',
        reference: editing.reference || '',
      });
    }
  }, [seller, business?.id, editing?.id]);

  if (seller && loadingMine) {
    return (
      <div className="scr">
        <Header title="Sucursal" />
        <div className="content">
          <div className="sk" style={{ height: 180 }} />
          <div className="sk" style={{ height: 44 }} />
        </div>
      </div>
    );
  }

  if (seller && !business) {
    return (
      <div className="scr">
        <Header title="Sucursal" />
        <div className="content">
          <Empty
            icon="store"
            title="No encontramos tu negocio"
            text="Vuelve a iniciar sesión o completa tu registro de vendedor."
          />
        </div>
      </div>
    );
  }

  const title = isNew
    ? seller
      ? 'Nueva sucursal'
      : 'Nueva dirección'
    : seller
    ? 'Editar sucursal'
    : 'Editar dirección';

  const leave = () => {
    if (dirty && !saving) setConfirmLeave(true);
    else navigate(-1);
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      setLocNote({
        kind: 'w',
        text: 'Tu navegador no permite usar la ubicación. Mueve el mapa hasta tu puerta.',
      });
      return;
    }
    setLocating(true);
    setLocNote(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPoint({ lat: position.coords.latitude, lng: position.coords.longitude });
        setErrors((previous) => ({ ...previous, address: '' }));
        setLocNote({
          kind: 's',
          text: 'Marcamos tu ubicación actual. Si no es exacta, mueve el mapa hasta tu puerta.',
        });
        setLocating(false);
      },
      (err) => {
        setLocNote({
          kind: 'w',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'No diste permiso para usar tu ubicación. Mueve el mapa hasta tu puerta.'
              : 'No pudimos obtener tu ubicación. Inténtalo otra vez o mueve el mapa hasta tu puerta.',
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (seller && !name.trim()) {
      next.name = 'Ponle un nombre a la sucursal, por ejemplo Sucursal Norte.';
    }
    if (looking) next.address = 'Espera un momento: estamos buscando la dirección del punto.';
    else if (!address.trim()) next.address = 'Mueve el mapa hasta tu puerta o usa “Usar mi ubicación actual”.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      if (seller) {
        const payload = {
          name: name.trim(),
          address,
          zone,
          reference: reference.trim(),
          geo: point,
        };
        const locations = isNew
          ? [...list, payload]
          : list.map((item: any) =>
              item.id === editing?.id ? payload : item
            );
        await api(`/businesses/${business.id}`, {
          method: 'PATCH',
          body: { locations },
        });
        toast(
          isNew
            ? `Guardaste ${payload.name}`
            : `Guardaste los cambios de ${payload.name}`
        );
      } else {
        const payload = {
          name: name.trim(),
          address,
          zone,
          reference: reference.trim(),
          geo: point,
        };
        // Las direcciones se guardan completas en PATCH /users/me.
        const current = user?.addresses || [];
        const addresses = isNew
          ? [...current, payload]
          : current.map((item: any) => (item.id === editing.id ? { ...item, ...payload } : item));
        const data = await api('/users/me', { method: 'PATCH', body: { addresses } });
        setUser(data.user);
        if (isNew && params.get('from') === 'cart') {
          const created = data.user.addresses[data.user.addresses.length - 1];
          update({ addressId: created.id });
        }
        toast(
          isNew
            ? `Guardaste ${payload.name || payload.address}`
            : `Guardaste los cambios de ${payload.name || payload.address}`
        );
      }
      navigate(-1);
    } catch (err: any) {
      setErrors({ form: err.message || 'No pudimos guardar.' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      if (seller) {
        const locations = list
          .filter((item: any) => item.id !== editing.id)
          .map((item: any) => ({
            name: item.name,
            address: item.address,
            zone: item.zone,
            reference: item.reference,
            pin: item.pin,
            geo: item.geo,
          }));
        await api(`/businesses/${business.id}`, {
          method: 'PATCH',
          body: { locations },
        });
      } else {
        const addresses = (user?.addresses || []).filter((item: any) => item.id !== editing.id);
        const data = await api('/users/me', { method: 'PATCH', body: { addresses } });
        setUser(data.user);
        if (params.get('from') === 'cart') {
          update({ addressId: data.user.addresses[0]?.id || null });
        }
      }
      setConfirmDelete(false);
      toast(`Eliminaste ${editing.name || editing.address}`);
      navigate(-1);
    } catch (err: any) {
      setErrors({ form: err.message || 'No pudimos eliminar.' });
      setConfirmDelete(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="scr">
      <Header title={title} onBack={leave} />
      <div className="content">
        <ErrorBanner error={errors.form} />
        <button
          type="button"
          className="btn btn-s"
          onClick={locateMe}
          disabled={locating}
        >
          <Icon name="pin" />
          {locating ? 'Buscando tu ubicación…' : 'Usar mi ubicación actual'}
        </button>
        {locNote ? <Alert kind={locNote.kind} title={locNote.text} /> : null}
        <Field
          label={seller ? 'Mueve el mapa hasta la puerta de tu local' : 'Mueve el mapa hasta tu puerta'}
          hint="Arrastra el mapa o toca un lugar: el pin queda en el centro."
          error={errors.address}
        >
          <MapPicker
            point={point}
            onChange={(next) => {
              setPoint(next);
              setLocNote(null);
            }}
          />
          {/* La dirección marcada, en grande, para confirmar que sí quedó. */}
          <div className="card row addr-marked" style={{ gap: 10, marginTop: 8, padding: "12px 14px" }} role="status" aria-live="polite">
            <Icon name="pin" />
            <span className="grow">
              <span className="lbl" style={{ display: 'block' }}>Dirección marcada</span>
              <b style={{ fontSize: 18, lineHeight: '24px' }}>{looking ? 'Buscando la dirección…' : address || 'Mueve el mapa hasta tu puerta'}</b>
              {!looking && zone ? <span className="muted" style={{ display: 'block' }}>{zone}</span> : null}
            </span>
          </div>
        </Field>

        {seller ? (
          <Field label="Nombre de la sucursal" htmlFor="aname" error={errors.name}>
            <input
              className="inp"
              id="aname"
              maxLength={30}
              value={name}
              placeholder="Ej. Sucursal Norte"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
        ) : (
          <div className="field">
            <span className="flabel">
              Nombre <span className="opt">(opcional)</span>
            </span>
            <div className="chips">
              {ANAMES.map((item) => (
                <button
                  type="button"
                  className={`chip ${
                    !customName && name === item ? 'on' : ''
                  }`}
                  aria-pressed={!customName && name === item}
                  key={item}
                  onClick={() => {
                    setCustomName(false);
                    setName(name === item ? '' : item);
                  }}
                >
                  {!customName && name === item ? <Icon name="check" /> : null}
                  {item}
                </button>
              ))}
              <button
                type="button"
                className={`chip ${customName ? 'on' : ''}`}
                aria-pressed={customName}
                onClick={() => {
                  setCustomName((value) => !value);
                  setName('');
                }}
              >
                <Icon name="plus" />
                Otro
              </button>
            </div>
            {customName ? (
              <input
                className="inp"
                maxLength={30}
                value={name}
                placeholder="Escribe el nombre, ej. Casa de mi mamá"
                aria-label="Nombre de la dirección"
                onChange={(event) => setName(event.target.value)}
              />
            ) : null}
            <p className="hint">
              Si no le pones nombre, la mostramos con la dirección.
            </p>
          </div>
        )}

        <Field
          label="Referencia"
          optional
          htmlFor="ref"
          hint={
            seller
              ? 'Ej. Portón café, al lado de la farmacia.'
              : 'Ej. Puerta verde, segundo piso.'
          }
        >
          <input
            className="inp"
            id="ref"
            maxLength={80}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </Field>

        {!isNew && list.length > 1 ? (
          <button
            type="button"
            className="btn btn-do"
            onClick={() => setConfirmDelete(true)}
          >
            <Icon name="trash" />
            {seller ? 'Eliminar sucursal' : 'Eliminar dirección'}
          </button>
        ) : null}
      </div>

      <div className="footer">
        <button className="btn btn-s" onClick={leave}>
          Cancelar
        </button>
        <button
          className="btn btn-p"
          onClick={save}
          disabled={saving}
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </div>

      {confirmLeave ? (
        <Sheet
          title="¿Salir sin guardar?"
          onClose={() => setConfirmLeave(false)}
          footer={
            <>
              <button
                className="btn btn-do"
                onClick={() => {
                  setConfirmLeave(false);
                  navigate(-1);
                }}
              >
                Salir sin guardar
              </button>
              <button
                className="btn btn-p"
                onClick={() => setConfirmLeave(false)}
              >
                Seguir editando
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 16 }}>
            {seller
              ? 'Perderás la ubicación y los datos que cambiaste en esta sucursal.'
              : 'Perderás la ubicación y los datos que marcaste en esta dirección.'}
          </p>
        </Sheet>
      ) : null}

      {confirmDelete ? (
        <Sheet
          title={`¿Eliminar ${editing?.name || editing?.address}?`}
          onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <button
                className="btn btn-s"
                onClick={() => setConfirmDelete(false)}
              >
                Cancelar
              </button>
              <button
                className="btn btn-do"
                onClick={remove}
                disabled={saving}
              >
                {seller ? 'Eliminar sucursal' : 'Eliminar dirección'}
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            {seller
              ? 'Los clientes ya no podrán elegir esta sucursal para recoger sus pedidos.'
              : 'Ya no aparecerá cuando elijas dónde recibir tu pedido.'}
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
