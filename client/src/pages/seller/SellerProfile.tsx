import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UploadPhoto } from '../../components/UploadPhoto';
import { Art } from '../../components/Art';
import { Header, TabBar } from '../../components/Chrome';
import { Icon } from '../../components/Icon';
import { Empty, ErrorBanner, Field, Sheet } from '../../components/UI';
import { DeleteAccount } from '../../components/DeleteAccount';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { ART_KINDS } from '../../lib/art';
import { RUBROS } from '../../lib/constants';
import { hoursText } from '../../lib/format';
import { canRetry, useFetch } from '../../lib/useFetch';

export function SellerProfile() {
  const { logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload, retrying } = useFetch('/businesses/mine');
  const business = data?.business;
  const products = data?.products || [];
  const locations = business?.locations || [];

  const [sheet, setSheet] = useState<
    null | 'data' | 'art' | 'locations' | 'share' | 'logout'
  >(null);
  const [form, setForm] = useState({
    name: '',
    rubro: 'Otro',
    phone: '',
    description: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = business
    ? `${window.location.origin}${import.meta.env.BASE_URL}negocio/${business.slug}`
    : '';
  const shareLabel = shareUrl.replace(/^https?:\/\//, '');
  const shareMessage = business
    ? `¡Hola! Mira el catálogo de ${business.name} en Ñam Ñam y haz tu pedido aquí: ${shareUrl}`
    : '';

  const openData = () => {
    if (!business) return;
    setForm({
      name: business.name || '',
      rubro: business.rubro || 'Otro',
      phone: business.phone || '',
      description: business.description || '',
    });
    setFormError('');
    setSheet('data');
  };

  const saveData = async () => {
    setFormError('');
    if (form.name.trim().length < 3) {
      setFormError('Escribe el nombre de tu negocio.');
      return;
    }
    if (form.phone && !/^[67]\d{7}$/.test(form.phone)) {
      setFormError('Escribe un celular de 8 dígitos que empiece con 6 o 7.');
      return;
    }
    setSaving(true);
    try {
      await api(`/businesses/${business.id}`, {
        method: 'PATCH',
        body: {
          name: form.name.trim(),
          rubro: form.rubro,
          phone: form.phone,
          description: form.description.trim(),
        },
      });
      reload();
      setSheet(null);
      toast('Guardaste los datos de tu negocio.');
    } catch (err: any) {
      setFormError(err.message || 'No pudimos guardar los datos.');
    } finally {
      setSaving(false);
    }
  };

  const changeArt = async (kind: string) => {
    try {
      await api(`/businesses/${business.id}`, {
        method: 'PATCH',
        body: { art: kind, photo: '' },
      });
      reload();
      setSheet(null);
      toast('Cambiaste la foto de tu negocio.');
    } catch (err: any) {
      toast(err.message || 'No pudimos cambiar la foto.', { kind: 'error' });
    }
  };

  const changePhoto = async (photo: string) => {
    try {
      await api(`/businesses/${business.id}`, { method: 'PATCH', body: { photo } });
      reload();
      setSheet(null);
      toast(photo ? 'Cambiaste la foto de tu negocio.' : 'Quitaste la foto de tu negocio.');
    } catch (err: any) {
      toast(err.message || 'No pudimos guardar la foto.', { kind: 'error' });
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard puede fallar en algunos navegadores; el enlace queda visible.
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="scr">
        <Header title="Perfil del negocio" big back={false} />
        <div className="content">
          <div className="sk" style={{ height: 140, borderRadius: 14 }} />
          <div className="sk" style={{ height: 60 }} />
          <div className="sk" style={{ height: 60 }} />
        </div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="scr">
        <Header title="Perfil del negocio" big back={false} />
        <div className="content">
          <Empty
            icon={canRetry(error) ? 'wifi' : 'store'}
            title={canRetry(error) ? 'No pudimos cargar tu negocio' : 'No encontramos tu negocio'}
            text={error?.message || 'Vuelve a iniciar sesión o completa tu registro.'}
            onRetry={canRetry(error) ? reload : undefined}
            retrying={retrying}
          />
        </div>
      </div>
    );
  }

  const futureExceptions = (business.exceptions || []).filter((exception: any) => {
    const [year, month, day] = exception.date.split('-').map(Number);
    const target = new Date(year, month - 1, day).getTime();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return target >= today;
  });

  return (
    <div className="scr">
      <Header title="Perfil del negocio" big back={false} />
      <div className="content">
        <button
          type="button"
          className="hero biz-photo"
          style={{ aspectRatio: '16/7' }}
          aria-label="Cambiar foto del negocio"
          onClick={() => setSheet('art')}
        >
          <Art kind={business.art} photo={business.photo} />
          <span className="photo-btn">
            <Icon name="camera" />
            Cambiar foto
          </span>
        </button>

        <div>
          <h2 className="h-tit">{business.name}</h2>
          <p className="muted">
            {business.rubro} · {products.length}{' '}
            {products.length === 1 ? 'producto' : 'productos'} ·{' '}
            {shareLabel}
          </p>
        </div>

        <div className="list">
          <button type="button" className="li" onClick={openData}>
            <span className="li-ic">
              <Icon name="store" />
            </span>
            <span className="grow">
              <b>Datos del negocio</b>
              <span className="muted" style={{ display: 'block' }}>
                {business.rubro} · WhatsApp {business.phone || 'sin número'}
              </span>
            </span>
            <Icon name="chev" className="chev" />
          </button>

          <button type="button" className="li" onClick={() => setSheet('locations')}>
            <span className="li-ic">
              <Icon name="pin" />
            </span>
            <span className="grow">
              <b>{locations.length > 1 ? 'Sucursales' : 'Ubicación'}</b>
              <span className="muted" style={{ display: 'block' }}>
                {locations.map((location: any) => location.name).join(' · ') ||
                  'Sin sucursales'}
              </span>
            </span>
            <Icon name="chev" className="chev" />
          </button>

          <Link className="li" to="/vendedor/horario">
            <span className="li-ic">
              <Icon name="clock" />
            </span>
            <span className="grow">
              <b>Horario de atención</b>
              <span className="muted" style={{ display: 'block' }}>
                {hoursText(business)}
                {futureExceptions.length
                  ? ` · ${futureExceptions.length} ${
                      futureExceptions.length === 1
                        ? 'día especial'
                        : 'días especiales'
                    }`
                  : ''}
              </span>
            </span>
            <Icon name="chev" className="chev" />
          </Link>

          <button type="button" className="li" onClick={() => setSheet('share')}>
            <span className="li-ic">
              <Icon name="share" />
            </span>
            <span className="grow">
              <b>Compartir mi catálogo</b>
              <span className="muted" style={{ display: 'block' }}>
                {shareLabel}
              </span>
            </span>
            <Icon name="chev" className="chev" />
          </button>
        </div>

        <button type="button" className="btn btn-g" onClick={() => setSheet('logout')}>
          <Icon name="logout" />
          Cerrar sesión
        </button>
        <DeleteAccount />
      </div>
      <TabBar active="/vendedor/perfil" />

      {sheet === 'data' ? (
        <Sheet
          title="Datos del negocio"
          onClose={() => setSheet(null)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setSheet(null)}>
                Cancelar
              </button>
              <button
                className="btn btn-p"
                onClick={saveData}
                disabled={saving}
              >
                {saving ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </>
          }
        >
          <ErrorBanner error={formError} />
          <Field label="Nombre del negocio" htmlFor="bname">
            <input
              className="inp"
              id="bname"
              maxLength={60}
              value={form.name}
              onChange={(event) =>
                setForm((previous) => ({ ...previous, name: event.target.value }))
              }
            />
          </Field>
          <Field label="Rubro" htmlFor="brubro">
            <select
              className="inp"
              id="brubro"
              value={form.rubro}
              onChange={(event) =>
                setForm((previous) => ({ ...previous, rubro: event.target.value }))
              }
            >
              {RUBROS.map((rubro) => (
                <option key={rubro} value={rubro}>
                  {rubro}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Celular con WhatsApp"
            htmlFor="bphone"
            hint="Desde este número coordinas el pago con tus clientes."
          >
            <input
              className="inp"
              id="bphone"
              inputMode="numeric"
              maxLength={8}
              value={form.phone}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  phone: event.target.value.replace(/\D/g, '').slice(0, 8),
                }))
              }
            />
          </Field>
          <Field label="Descripción" optional htmlFor="bdesc">
            <textarea
              className="inp"
              id="bdesc"
              maxLength={160}
              value={form.description}
              placeholder="Cuéntales a tus clientes qué haces"
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  description: event.target.value,
                }))
              }
            />
          </Field>
        </Sheet>
      ) : null}

      {sheet === 'art' ? (
        <Sheet title="Foto del negocio" onClose={() => setSheet(null)}>
          <p className="muted">
            Es lo primero que ven los clientes en el inicio y en tu catálogo.
          </p>
          <UploadPhoto onPhoto={changePhoto} />
          {business.photo ? (
            <button type="button" className="btn btn-g" onClick={() => changePhoto('')}>
              <Icon name="trash" />
              Quitar foto y usar ilustración
            </button>
          ) : null}
          <p className="lbl">Ilustraciones</p>
          <div className="art-picker">
            {ART_KINDS.map((kind) => (
              <button
                type="button"
                className={`art-opt ${!business.photo && business.art === kind ? 'on' : ''}`}
                key={kind}
                onClick={() => changeArt(kind)}
                aria-label={`Foto ${kind}`}
                aria-pressed={business.art === kind}
              >
                <Art kind={kind} />
                {!business.photo && business.art === kind ? (
                  <span className="art-check">
                    <Icon name="check" />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}

      {sheet === 'locations' ? (
        <Sheet title={locations.length > 1 ? 'Sucursales' : 'Ubicación'} onClose={() => setSheet(null)}>
          <p className="muted">
            Los clientes eligen en cuál recoger su pedido. Ponles un nombre fácil
            de reconocer.
          </p>
          <div className="list">
            {locations.map((location: any) => (
              <Link
                className="li"
                to={`/vendedor/sucursal/${location.id}`}
                key={location.id}
                onClick={() => setSheet(null)}
              >
                <span className="li-ic">
                  <Icon name="pin" />
                </span>
                <span className="grow">
                  <b>{location.name}</b>
                  <span className="muted" style={{ display: 'block' }}>
                    {location.address}
                    {location.zone ? `, ${location.zone}` : ''}
                  </span>
                </span>
                <Icon name="chev" className="chev" />
              </Link>
            ))}
          </div>
          <Link
            className="btn btn-s"
            to="/vendedor/sucursal/nuevo"
            onClick={() => setSheet(null)}
          >
            <Icon name="plus" />
            Agregar sucursal
          </Link>
        </Sheet>
      ) : null}

      {sheet === 'share' ? (
        <Sheet title="Compartir mi catálogo" onClose={() => setSheet(null)}>
          <div className="success" style={{ paddingTop: 8 }}>
            <h1 className="h-tit" style={{ fontSize: 22 }}>
              Tu enlace
            </h1>
            <p className="muted" style={{ fontSize: 15 }}>
              Cuando un cliente te pida por WhatsApp, mándale este enlace: abre
              directo tu catálogo.
            </p>
            <div className="between card" style={{ width: '100%' }}>
              <span className="num" style={{ wordBreak: 'break-all' }}>
                {shareUrl}
              </span>
              <button type="button" className="btn btn-g" onClick={copy}>
                <Icon name={copied ? 'check' : 'copy'} />
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <p className="hint" style={{ textAlign: 'left' }}>
              <Icon name="info" />
              <span>
                Cualquiera puede ver tu catálogo con el enlace. Para pedir, le
                pedimos crear su cuenta con su nombre y WhatsApp.
              </span>
            </p>
          </div>
          <a
            className="btn btn-p"
            href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="wa" />
            Compartir por WhatsApp
          </a>
        </Sheet>
      ) : null}

      {sheet === 'logout' ? (
        <Sheet
          title="¿Cerrar sesión?"
          onClose={() => setSheet(null)}
          footer={
            <>
              <button className="btn btn-s" onClick={() => setSheet(null)}>
                Cancelar
              </button>
              <button className="btn btn-p" onClick={signOut}>
                Cerrar sesión
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            Tendrás que ingresar de nuevo con tu correo y contraseña.
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
