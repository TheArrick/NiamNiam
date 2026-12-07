import { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { SESSION_EXPIRED } from './lib/api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider, ToastViewport } from './context/ToastContext';
import { ConnectionBanner } from './components/Connection';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { BusinessPage } from './pages/Business';
import { ProductPage } from './pages/Product';
import { CartPage } from './pages/Cart';
import { Review } from './pages/Review';
import { OrderSent } from './pages/OrderSent';
import { Orders } from './pages/Orders';
import { OrderDetail } from './pages/OrderDetail';
import { Notifications } from './pages/Notifications';
import { Profile } from './pages/Profile';
import { AddressEditor } from './pages/AddressEditor';
import { SellerOrders } from './pages/seller/SellerOrders';
import { SellerOrderDetail } from './pages/seller/SellerOrderDetail';
import { SellerCalendar } from './pages/seller/SellerCalendar';
import { SellerCatalog } from './pages/seller/SellerCatalog';
import { ProductForm } from './pages/seller/ProductForm';
import { SellerProfile } from './pages/seller/SellerProfile';
import { SellerStock } from './pages/seller/SellerStock';
import { SellerHours } from './pages/seller/SellerHours';

function StatusBar() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => {
      const date = new Date();
      setTime(
        `${String(date.getHours()).padStart(2, '0')}:${String(
          date.getMinutes()
        ).padStart(2, '0')}`
      );
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="statusbar" aria-hidden="true">
      <span>{time}</span>
      <span className="sb-icons">▂▄▆ ᯤ ▭</span>
    </div>
  );
}

function Protected() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

function Role({ role, children }) {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role !== role) {
    return <Navigate to={user.role === 'seller' ? '/vendedor' : '/'} replace />;
  }
  return children;
}

// Catálogo abierto: un visitante sin cuenta (por ejemplo, desde el enlace que el
// negocio comparte por WhatsApp) puede ver productos y llenar el carrito. Solo al
// hacer el pedido se le pide iniciar sesión o crear una cuenta.
function ClientOrGuest() {
  const { user } = useAuth();
  if (user?.role === 'seller') return <Navigate to="/vendedor" replace />;
  return <Outlet />;
}

// Si el servidor rechaza el token a mitad de uso (lib/api.ts lanza el evento),
// llevamos al usuario a /login con el aviso y lo devolvemos a donde estaba al
// volver a ingresar.
function SessionWatcher() {
  const navigate = useNavigate();
  const location = useLocation();
  const here = useRef(location.pathname);
  here.current = location.pathname;

  useEffect(() => {
    const onExpired = () => {
      if (here.current === '/login') return;
      navigate('/login', {
        replace: true,
        state: { from: here.current, reason: 'expired' },
      });
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, [navigate]);

  return null;
}

function Splash() {
  return (
    <div className="scr">
      <div className="content" style={{ justifyContent: 'center' }}>
        <div className="empty">
          <div
            className="logo"
            style={{ width: 72, height: 72, borderRadius: 20, fontSize: 26 }}
          >
            ÑÑ
          </div>
          <h1 className="h-tit">Ñam Ñam</h1>
          <p className="muted">Cargando tu cuenta…</p>
        </div>
      </div>
    </div>
  );
}

function Frame() {
  const { booting } = useAuth();
  return (
    <div className="stage">
      <div className="phone">
        <StatusBar />
        <ConnectionBanner />
        <SessionWatcher />
        <div className="vp">
          {booting ? (
            <Splash />
          ) : (
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/registro" element={<Register />} />
              <Route element={<ClientOrGuest />}>
                <Route path="negocio/:id" element={<BusinessPage />} />
                <Route path="producto/:id" element={<ProductPage />} />
                <Route path="carrito" element={<CartPage />} />
              </Route>
              <Route element={<Protected />}>
                <Route element={<Role role="client"><Outlet /></Role>}>
                  <Route index element={<Home />} />
                  <Route path="buscar" element={<Search />} />
                  <Route path="revisar" element={<Review />} />
                  <Route path="pedido-enviado/:id" element={<OrderSent />} />
                  <Route path="pedidos" element={<Orders />} />
                  <Route path="pedidos/:id" element={<OrderDetail />} />
                  <Route path="perfil" element={<Profile />} />
                  <Route path="direcciones/:id?" element={<AddressEditor />} />
                </Route>

                <Route path="notificaciones" element={<Notifications />} />

                <Route element={<Role role="seller"><Outlet /></Role>}>
                  <Route path="vendedor" element={<SellerOrders />} />
                  <Route
                    path="vendedor/pedidos/:id"
                    element={<SellerOrderDetail />}
                  />
                  <Route
                    path="vendedor/calendario"
                    element={<SellerCalendar />}
                  />
                  <Route
                    path="vendedor/catalogo"
                    element={<SellerCatalog />}
                  />
                  <Route path="vendedor/stock" element={<SellerStock />} />
                  <Route
                    path="vendedor/catalogo/nuevo"
                    element={<ProductForm />}
                  />
                  <Route
                    path="vendedor/catalogo/:id"
                    element={<ProductForm />}
                  />
                  <Route
                    path="vendedor/sucursal/:id?"
                    element={<AddressEditor />}
                  />
                  <Route path="vendedor/horario" element={<SellerHours />} />
                  <Route
                    path="vendedor/perfil"
                    element={<SellerProfile />}
                  />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </div>
        <ToastViewport />
      </div>
    </div>
  );
}

// En GitHub Pages la app vive en /<repo>/; BASE_URL lo define Vite según VITE_BASE.
const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export function App() {
  return (
    <BrowserRouter basename={basename}>
      <AuthProvider>
        <CartProvider>
          <ToastProvider>
            <Frame />
          </ToastProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
