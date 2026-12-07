import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { MapPicker } from '../components/MapPicker';
import { Empty, ErrorBanner, Field, Sheet } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { ANAMES } from '../lib/constants';
import { addrFromPin } from '../lib/map';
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

  const [pin, setPin] = useState<number[]>([50, 46]);
  const [address, setAddress] = useState(addrFromPin([50, 46]));
  const [name, setName] = useState('');
  const [customName, setCustomName] = useState(false);
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (seller) {
      if (!business) return;
      if (editing) {
        setPin(editing.pin || [50, 46]);
        setAddress(editing.address || addrFromPin(editing.pin || [50, 46]));
        setName(editing.name || '');
        setCustomName(false);
        setReference(editing.reference || '');
      } else {
        setPin([50, 46]);
        setAddress(addrFromPin([50, 46]));
        setName('');
        setReference('');
      }
      return;
    }
    if (editing) {
      setPin(editing.pin || [50, 46]);
      setAddress(editing.address || addrFromPin(editing.pin || [50, 46]));
      setName(editing.name || '');
      setCustomName(
        Boolean(editing.name) && !ANAMES.includes(String(editing.name))
      );
      setReference(editing.reference || '');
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

  const save = async () => {
    const next: Record<string, string> = {};
    if (seller && !name.trim()) {
      next.name = 'Ponle un nombre a la sucursal, por ejemplo Sucursal Norte.';
    }
    if (!address.trim()) next.address = 'Toca el mapa para ubicar la dirección.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      if (seller) {
        const payload = {
          name: name.trim(),
          address,
          zone: editing?.zone || 'Centro',
          reference: reference.trim(),
          pin,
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
          zone: editing?.zone || 'Centro',
          reference: reference.trim(),
          pin,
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
      <Header title={title} />
      <div className="content">
        <ErrorBanner error={errors.form} />
        <Field
          label={seller ? 'Toca el mapa en la puerta de tu local' : 'Toca el mapa en tu puerta'}
          error={errors.address}
        >
          <MapPicker
            pin={pin}
            onChange={(next: number[], nextAddress: string) => {
              setPin(next);
              setAddress(nextAddress);
              setErrors((previous) => ({ ...previous, address: '' }));
            }}
          />
          <div className="meta" style={{ color: 'var(--texto)', marginTop: 8 }}>
            <Icon name="pin" />
            <span>
              <b>{address}</b>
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
        <button className="btn btn-s" onClick={() => navigate(-1)}>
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
