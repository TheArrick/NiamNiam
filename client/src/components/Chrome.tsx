import { Link, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export function Header({ title, subtitle, big = false, back = true, right, onBack }: any) {
  const navigate = useNavigate();
  return (
    <header className={`hdr ${big ? 'big' : ''}`}>
      {back && (
        <button
          type="button"
          className="ibtn"
          onClick={() => (onBack ? onBack() : navigate(-1))}
          aria-label="Volver"
        >
          <Icon name="back" />
        </button>
      )}
      <h1>
        {title}
        {subtitle ? <span className="sub">{subtitle}</span> : null}
      </h1>
      {right}
    </header>
  );
}

export function BellButton({ unread = false }: any) {
  return (
    <Link
      className="ibtn"
      to="/notificaciones"
      aria-label={`Notificaciones${unread ? ', tienes nuevas' : ''}`}
    >
      <Icon name="bell" />
      {unread ? <span className="dot" /> : null}
    </Link>
  );
}

export function CartButton() {
  const { count } = useCart();
  return (
    <Link className="ibtn" to="/carrito" aria-label={`Carrito, ${count} productos`}>
      <Icon name="cart" />
      {count ? <span className="badge-n">{count}</span> : null}
    </Link>
  );
}

export function TabBar({ active }: any) {
  const { user } = useAuth();
  const seller = user?.role === 'seller';
  const tabs = seller
    ? [
        ['/vendedor', 'Pedidos', 'list'],
        ['/vendedor/calendario', 'Calendario', 'cal'],
        ['/vendedor/catalogo', 'Catálogo', 'box'],
        ['/vendedor/stock', 'Stock', 'stock'],
        ['/vendedor/perfil', 'Perfil', 'user'],
      ]
    : [
        ['/', 'Inicio', 'home'],
        ['/pedidos', 'Mis pedidos', 'list'],
        ['/perfil', 'Perfil', 'user'],
      ];
  return (
    <nav className="tabbar" aria-label="Navegación principal">
      {tabs.map(([to, label, icon]) => (
        <Link
          key={to}
          to={to}
          className={active === to ? 'on' : ''}
          aria-current={active === to ? 'page' : undefined}
        >
          <Icon name={icon} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function CheckMark() {
  return (
    <svg className="check" viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="46" />
      <path d="M28 50 l13 13 l27 -29" />
    </svg>
  );
}
