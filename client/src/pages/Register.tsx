import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Header } from '../components/Chrome';
import { Icon } from '../components/Icon';
import { ErrorBanner, Field } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { RUBROS } from '../lib/constants';

function passwordStrength(value: string) {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value) || value.length >= 12) score += 1;
  return score;
}

function PasswordMeter({ value }: { value: string }) {
  const score = passwordStrength(value);
  const label = ['Escribe al menos 8 caracteres', 'Débil', 'Aceptable', 'Buena', 'Muy buena'][
    value ? Math.max(1, score) : 0
  ];
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className={`bar ${score <= 1 ? 'full' : score === 2 ? 'warn' : ''}`}>
        <i style={{ width: `${value ? Math.max(1, score) * 25 : 0}%` }} />
      </div>
      <p className="hint">{label}</p>
    </div>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from;
  const [step, setStep] = useState<'role' | 'form'>('role');
  const [role, setRole] = useState<'client' | 'seller' | ''>('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    businessName: '',
    rubro: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'seller' ? '/vendedor' : '/'} replace />;
  }

  const set = (key: string, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (role === 'client') {
      if (!form.name.trim()) return setError('Escribe tu nombre.');
    } else {
      if (form.businessName.trim().length < 3)
        return setError('Escribe el nombre de tu negocio.');
      if (!form.rubro) return setError('Elige el rubro de tu negocio.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email))
      return setError('Escribe un correo válido.');
    if (form.password.length < 8)
      return setError('La contraseña debe tener al menos 8 caracteres.');
    if (!/^[67]\d{7}$/.test(form.phone))
      return setError('Escribe un celular de 8 dígitos que empiece con 6 o 7.');
    setLoading(true);
    try {
      const payload: any = {
        role,
        name: form.name.trim() || form.businessName.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone,
      };
      if (role === 'seller') {
        payload.businessName = form.businessName.trim();
        payload.rubro = form.rubro;
        payload.businessPhone = form.phone;
      }
      const nextUser = await register(payload);
      navigate(from || (nextUser.role === 'seller' ? '/vendedor' : '/'), {
        replace: true,
      });
    } catch (err: any) {
      setError(err.message || 'No pudimos crear tu cuenta.');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'role') {
    return (
      <div className="scr">
        <Header title="Crear cuenta" />
        <div className="content">
          <p className="lbl">Paso 1 de 2</p>
          <h2 className="h-tit">¿Cómo usarás Ñam Ñam?</h2>
          <div className="stack">
            {[
              ['client', 'Soy cliente', 'Quiero pedir tortas, postres y bebidas'],
              [
                'seller',
                'Soy vendedor',
                'Tengo una repostería, cafetería u otro negocio',
              ],
            ].map(([value, title, text]) => (
              <label
                className={`opt ${role === value ? 'sel' : ''}`}
                key={value}
                style={{
                  border: `1.5px solid ${
                    role === value ? 'var(--canela)' : 'var(--borde-fuerte)'
                  }`,
                  borderRadius: 12,
                }}
              >
                <input
                  type="radio"
                  name="rol"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value as 'client' | 'seller')}
                />
                <span className="grow">
                  <b>{title}</b>
                  <span className="muted" style={{ display: 'block' }}>
                    {text}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="footer">
          <button className="btn btn-p" onClick={() => setStep('form')} disabled={!role}>
            Siguiente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="scr">
      <Header
        title={role === 'seller' ? 'Registro de vendedor' : 'Registro de cliente'}
      />
      <form className="content" onSubmit={submit} style={{ display: 'flex' }}>
        <p className="lbl">Paso 2 de 2</p>
        <ErrorBanner error={error} />
        {role === 'seller' ? (
          <>
            <Field label="Nombre del negocio" htmlFor="bname">
              <input
                className="inp"
                id="bname"
                value={form.businessName}
                placeholder="Ej. Pastelería Dulce Hogar"
                onChange={(event) => set('businessName', event.target.value)}
              />
            </Field>
            <div className="field">
              <span className="flabel">Rubro</span>
              <div className="chips">
                {RUBROS.map((rubro) => (
                  <button
                    type="button"
                    className={`chip ${form.rubro === rubro ? 'on' : ''}`}
                    key={rubro}
                    onClick={() => set('rubro', rubro)}
                  >
                    {rubro}
                  </button>
                ))}
              </div>
            </div>
            <Field
              label="Celular del negocio con WhatsApp"
              htmlFor="phone"
              hint="Desde este número coordinarás el pago con tus clientes."
            >
              <input
                className="inp"
                id="phone"
                inputMode="numeric"
                maxLength={8}
                value={form.phone}
                placeholder="Ej. 70098765"
                onChange={(event) =>
                  set('phone', event.target.value.replace(/\D/g, '').slice(0, 8))
                }
              />
            </Field>
            <Field label="Nombre del responsable" htmlFor="name">
              <input
                className="inp"
                id="name"
                value={form.name}
                placeholder="Ej. Ana Pérez"
                onChange={(event) => set('name', event.target.value)}
              />
            </Field>
          </>
        ) : (
          <>
            <Field label="Nombre completo" htmlFor="name">
              <input
                className="inp"
                id="name"
                value={form.name}
                autoComplete="name"
                placeholder="Ej. Mayra Jaldín"
                onChange={(event) => set('name', event.target.value)}
              />
            </Field>
            <Field
              label="Celular con WhatsApp"
              htmlFor="phone"
              hint="Cuando un negocio acepte tu pedido, te llegará el resumen por WhatsApp."
            >
              <input
                className="inp"
                id="phone"
                inputMode="numeric"
                maxLength={8}
                value={form.phone}
                placeholder="Ej. 70012345"
                onChange={(event) =>
                  set('phone', event.target.value.replace(/\D/g, '').slice(0, 8))
                }
              />
            </Field>
          </>
        )}
        <Field label="Correo electrónico" htmlFor="email">
          <input
            className="inp"
            id="email"
            type="email"
            value={form.email}
            placeholder="ejemplo@correo.com"
            onChange={(event) => set('email', event.target.value)}
          />
        </Field>
        <Field label="Contraseña" htmlFor="password">
          <div className="inp-wrap">
            <input
              className="inp"
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              placeholder="Mínimo 8 caracteres"
              onChange={(event) => set('password', event.target.value)}
            />
            <button
              type="button"
              className="ibtn"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              <Icon name={showPassword ? 'eyeoff' : 'eye'} />
            </button>
          </div>
          <PasswordMeter value={form.password} />
        </Field>
        {role === 'seller' ? (
          <p className="hint">
            Después podrás configurar tu ubicación, horario y catálogo.
          </p>
        ) : null}
        <div className="footer" style={{ margin: 'auto -16px -16px' }}>
          <button
            type="button"
            className="btn btn-s"
            onClick={() => setStep('role')}
          >
            Atrás
          </button>
          <button className="btn btn-p" type="submit" disabled={loading}>
            {loading ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </div>
      </form>
    </div>
  );
}
