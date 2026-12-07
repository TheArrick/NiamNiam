import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Header, TabBar } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { ErrorBanner, Field, Sheet } from '../components/UI';
import { DeleteAccount } from '../components/DeleteAccount';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { ALERGENOS } from '../lib/constants';

export function Profile() {
  const { user, setUser, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const dirty =
    form.name !== (user?.name || '') ||
    form.email !== (user?.email || '') ||
    form.phone !== (user?.phone || '');
  const initials = String(user?.name || '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const save = async () => {
    setError('');
    if (!form.name.trim()) return setError('Escribe tu nombre.');
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email)) {
      return setError('Escribe un correo válido.');
    }
    if (!/^[67]\d{7}$/.test(form.phone)) {
      return setError('Escribe un celular de 8 dígitos que empiece con 6 o 7.');
    }
    setSaving(true);
    try {
      const data = await api('/users/me', {
        method: 'PATCH',
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone,
        },
      });
      setUser(data.user);
      toast('Guardaste los cambios de tu perfil.');
    } catch (err: any) {
      setError(err.message || 'No pudimos guardar tus datos.');
    } finally {
      setSaving(false);
    }
  };

  // Se marcan las alergias y se guardan con el botón; el aviso confirma y permite deshacer.
  const savedAllergies: string[] = user?.allergies || [];
  const [allergies, setAllergies] = useState<string[]>(savedAllergies);
  const [savingAllergies, setSavingAllergies] = useState(false);
  const allergiesDirty =
    allergies.length !== savedAllergies.length || allergies.some((item) => !savedAllergies.includes(item));

  const toggleAllergy = (allergy: string) =>
    setAllergies((current) =>
      current.includes(allergy) ? current.filter((item) => item !== allergy) : [...current, allergy]
    );

  const saveAllergies = async (next: string[], previous: string[], undo = false) => {
    setSavingAllergies(true);
    try {
      const data = await api('/users/me', { method: 'PATCH', body: { allergies: next } });
      setUser(data.user);
      setAllergies(data.user.allergies || []);
      toast(undo ? 'Volviste a tus alergias anteriores.' : 'Alergias guardadas', {
        action: undo ? undefined : { label: 'Deshacer', fn: () => saveAllergies(previous, next, true) },
      });
    } catch (err: any) {
      toast(err.message || 'No pudimos guardar tus alergias. Inténtalo otra vez.', { kind: 'error' });
    } finally {
      setSavingAllergies(false);
    }
  };

  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="scr">
      <Header title="Perfil" big back={false} />
      <div className="content">
        <div className="row" style={{ gap: 14 }}>
          <div className="avatar">{initials}</div>
          <div>
            <b style={{ fontSize: 18 }}>{user?.name}</b>
            <p className="muted">Cliente</p>
          </div>
        </div>

        <div className="stack">
          <h2 className="h-sec" style={{ fontSize: 16 }}>
            Mis datos
          </h2>
          <ErrorBanner error={error} />
          <Field label="Nombre completo" htmlFor="pname">
            <input
              className="inp"
              id="pname"
              value={form.name}
              onChange={(event) =>
                setForm((previous) => ({ ...previous, name: event.target.value }))
              }
            />
          </Field>
          <Field label="Correo electrónico" htmlFor="pemail">
            <input
              className="inp"
              id="pemail"
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm((previous) => ({ ...previous, email: event.target.value }))
              }
            />
          </Field>
          <Field
            label="Celular con WhatsApp"
            htmlFor="pphone"
            hint={
              <>
                <Icon name="wa" />
                Aquí te llegan los resúmenes de tus pedidos aceptados
              </>
            }
          >
            <input
              className="inp"
              id="pphone"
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
          <button
            type="button"
            className="btn btn-p"
            onClick={save}
            disabled={!dirty || saving}
          >
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>

        <hr className="sep" />

        <div className="stack">
          <h2 className="h-sec" style={{ fontSize: 16 }}>
            Mis direcciones
          </h2>
          <p className="muted">Para los pedidos con envío a domicilio.</p>
          <div className="list">
            {(user?.addresses || []).map((address) => (
              <Link
                className="li"
                to={`/direcciones/${address.id}`}
                key={address.id}
              >
                <span className="li-ic">
                  <Icon name={address.name === 'Casa' ? 'home' : 'pin'} />
                </span>
                <span className="grow">
                  <b>{address.name || address.address}</b>
                  {address.name || address.reference ? (
                    <span className="muted" style={{ display: 'block' }}>
                      {[
                        address.name ? address.address : '',
                        address.reference ? `Ref.: ${address.reference}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  ) : null}
                </span>
                <Icon name="chev" className="chev" />
              </Link>
            ))}
          </div>
          <Link className="btn btn-s" to="/direcciones/nuevo">
            <Icon name="plus" />
            Agregar dirección
          </Link>
        </div>

        <hr className="sep" />

        <div className="stack">
          <h2 className="h-sec" style={{ fontSize: 16 }}>
            Mis alergias
          </h2>
          <p className="muted">Marca lo que no puedes comer y toca “Guardar alergias”.</p>
          <div className="chips">
            {ALERGENOS.map((allergy) => {
              const active = allergies.includes(allergy);
              return (
                <button
                  type="button"
                  className={`chip ${active ? 'on' : ''}`}
                  aria-pressed={active}
                  key={allergy}
                  onClick={() => toggleAllergy(allergy)}
                >
                  {active ? <Icon name="check" /> : null}
                  {allergy}
                </button>
              );
            })}
          </div>
          <p className="hint">
            <Icon name="info" />
            Te avisaremos si un producto contiene alguna de estas
          </p>
          {allergiesDirty ? (
            <p className="hint" style={{ color: 'var(--aviso)' }}>
              <Icon name="alert" />
              Tienes cambios sin guardar.
            </p>
          ) : null}
          <button
            type="button"
            className="btn btn-p"
            onClick={() => saveAllergies(allergies, savedAllergies)}
            disabled={!allergiesDirty || savingAllergies}
          >
            {savingAllergies ? 'Guardando…' : 'Guardar alergias'}
          </button>
        </div>

        <hr className="sep" />

        <button
          type="button"
          className="btn btn-g"
          onClick={() => setConfirmLogout(true)}
        >
          <Icon name="logout" />
          Cerrar sesión
        </button>
        <DeleteAccount />
      </div>
      <TabBar active="/perfil" />

      {confirmLogout ? (
        <Sheet
          title="¿Cerrar sesión?"
          onClose={() => setConfirmLogout(false)}
          footer={
            <>
              <button
                className="btn btn-s"
                onClick={() => setConfirmLogout(false)}
              >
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
