import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Alert, ErrorBanner, Field, Sheet } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { DEMO } from '../lib/constants';
import { startFreshSpace } from '../lib/api';

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmFresh, setConfirmFresh] = useState(false);

  // Enlace para una persona nueva en un navegador ya usado: /login?nueva
  useEffect(() => {
    if (new URLSearchParams(location.search).has('nueva')) startFreshSpace();
  }, [location.search]);

  if (user) {
    const from = (location.state as any)?.from;
    return (
      <Navigate
        to={from || (user.role === 'seller' ? '/vendedor' : '/')}
        replace
      />
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim()) return setError('Escribe tu correo electrónico.');
    if (!password) return setError('Escribe tu contraseña.');
    setLoading(true);
    try {
      const nextUser = await login(email.trim(), password);
      const from = (location.state as any)?.from;
      navigate(from || (nextUser.role === 'seller' ? '/vendedor' : '/'), {
        replace: true,
      });
    } catch (err: any) {
      setError(err.message || 'No pudimos ingresar.');
    } finally {
      setLoading(false);
    }
  };

  const demo = async (role: 'client' | 'seller') => {
    setEmail(DEMO[role].email);
    setPassword(DEMO[role].password);
    setError('');
    setLoading(true);
    try {
      const nextUser = await login(DEMO[role].email, DEMO[role].password);
      const from = (location.state as any)?.from;
      navigate(from || (nextUser.role === 'seller' ? '/vendedor' : '/'), {
        replace: true,
      });
    } catch (err: any) {
      setError(err.message || 'No pudimos ingresar con la cuenta de prueba.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scr">
      <div className="content" style={{ justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }} className="stack">
          <div
            style={{
              margin: '0 auto',
              width: 72,
              height: 72,
              borderRadius: 20,
              background: 'var(--canela)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              font: '800 26px var(--f)',
            }}
          >
            ÑÑ
          </div>
          <h1 className="h-tit" style={{ fontSize: 28, lineHeight: '34px' }}>
            Ñam Ñam
          </h1>
          <p className="muted">Pide hoy, recoge cuando quieras</p>
        </div>
        {(location.state as any)?.reason === 'expired' && !error ? (
          <Alert kind="w" title="Tu sesión terminó. Vuelve a ingresar." />
        ) : null}
        {(location.state as any)?.reason === 'checkout' ? (
          <Alert kind="i" title="Ingresa para enviar tu pedido">
            Tu carrito queda guardado. Si no tienes cuenta, créala en un minuto.
          </Alert>
        ) : null}
        <ErrorBanner error={error} />
        <form className="stack" onSubmit={submit}>
          <Field label="Correo electrónico" htmlFor="email">
            <input
              className="inp"
              id="email"
              type="email"
              value={email}
              autoComplete="email"
              placeholder="ejemplo@correo.com"
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field label="Contraseña" htmlFor="password">
            <div className="inp-wrap">
              <input
                className="inp"
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                autoComplete="current-password"
                placeholder="Tu contraseña"
                onChange={(event) => setPassword(event.target.value)}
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
          </Field>
          <button className="btn btn-p" type="submit" disabled={loading}>
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
        <div className="stack">
          <p className="lbl">Cuentas de prueba</p>
          <div className="grid2">
            <button
              type="button"
              className="btn btn-s"
              onClick={() => demo('client')}
              disabled={loading}
            >
              Cliente
            </button>
            <button
              type="button"
              className="btn btn-s"
              onClick={() => demo('seller')}
              disabled={loading}
            >
              Vendedor
            </button>
          </div>
          <button
            type="button"
            className="link"
            style={{ alignSelf: 'center', fontSize: 14 }}
            onClick={() => setConfirmFresh(true)}
          >
            ¿Otra persona va a probar aquí? Empezar con datos nuevos
          </button>
        </div>
        <p className="muted" style={{ textAlign: 'center' }}>
          ¿No tienes cuenta?{' '}
          <Link className="link" to="/registro" state={location.state}>
            Crear cuenta
          </Link>
        </p>
        <Alert kind="i" title="Cuentas demo">
          Cliente: mayra@correo.com · Vendedor: vendedor@namnam.com. La contraseña
          es namnam123.
        </Alert>
      </div>

      {confirmFresh ? (
        <Sheet
          title="¿Empezar con datos nuevos?"
          onClose={() => setConfirmFresh(false)}
          footer={
            <>
              <button type="button" className="btn btn-s" onClick={() => setConfirmFresh(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-p" onClick={startFreshSpace}>
                Sí, empezar de nuevo
              </button>
            </>
          }
        >
          <p className="muted" style={{ color: 'var(--texto)', fontSize: 15 }}>
            Las cuentas de prueba vuelven a como estaban al principio: pedidos,
            catálogo, horarios y perfil. Lo que hiciste en este navegador se pierde.
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
