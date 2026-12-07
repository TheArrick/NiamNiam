import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth } from './AuthContext';

const STORAGE_KEY = 'namnam.cart';

const emptyCart = () => ({
  businessId: null,
  businessName: null,
  businessArt: 'default',
  items: [],
  mode: 'local',
  pickupLocationId: null,
  addressId: null,
  date: null,
  time: null,
  name: '',
  phone: '',
});

function readCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyCart();
    const parsed = JSON.parse(raw);
    return { ...emptyCart(), ...parsed, items: Array.isArray(parsed.items) ? parsed.items : [] };
  } catch {
    return emptyCart();
  }
}

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(readCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const clear = () => setCart(emptyCart());
    window.addEventListener('namnam:logout', clear);
    return () => window.removeEventListener('namnam:logout', clear);
  }, []);

  useEffect(() => {
    if (!user) return;
    setCart((previous) => ({
      ...previous,
      name: previous.name || user.name || '',
      phone: previous.phone || user.phone || '',
      addressId:
        previous.addressId &&
        user.addresses?.some((address) => address.id === previous.addressId)
          ? previous.addressId
          : user.addresses?.[0]?.id || null,
    }));
  }, [user]);

  const addItem = useCallback(
    ({ business, product, size, qty = 1, note = '', replace = false }) => {
      const conflict =
        cart.businessId &&
        cart.businessId !== business.id &&
        cart.items.length > 0 &&
        !replace;
      if (conflict) return { conflict: true };

      setCart((previous) => {
        const sameBusiness = previous.businessId === business.id;
        const base = sameBusiness && previous.items.length
          ? previous
          : {
              ...emptyCart(),
              businessId: business.id,
              businessName: business.name,
              businessArt: business.art,
              mode: previous.mode === 'delivery' ? 'delivery' : 'local',
              pickupLocationId: business.locations?.[0]?.id || null,
              addressId: previous.addressId || user?.addresses?.[0]?.id || null,
              name: previous.name || user?.name || '',
              phone: previous.phone || user?.phone || '',
            };

        if (!base.pickupLocationId) {
          base.pickupLocationId = business.locations?.[0]?.id || null;
        }

        const key = `${product.id}|${size.label}|${note}`;
        const existing = base.items.find((item) => item.key === key);
        const items = existing
          ? base.items.map((item) =>
              item.key === key
                ? { ...item, qty: Math.min(50, item.qty + qty) }
                : item
            )
          : [
              ...base.items,
              {
                key,
                productId: product.id,
                name: product.name,
                photo: product.photo || '',
                art: product.art,
                size: size.label,
                price: size.price,
                qty,
                note,
              },
            ];
        return { ...base, items };
      });
      return { ok: true };
    },
    [cart.businessId, cart.items.length, user]
  );

  const setQty = useCallback((key, qty) => {
    setCart((previous) => ({
      ...previous,
      items:
        qty <= 0
          ? previous.items.filter((item) => item.key !== key)
          : previous.items.map((item) =>
              item.key === key ? { ...item, qty: Math.min(50, qty) } : item
            ),
    }));
  }, []);

  const removeItem = useCallback((key) => {
    setCart((previous) => {
      const items = previous.items.filter((item) => item.key !== key);
      return items.length ? { ...previous, items } : emptyCart();
    });
  }, []);

  // Deshacer "quitar del carrito": vuelve a poner el producto en su lugar con la
  // misma cantidad, tamaño y nota. Si mientras tanto el carrito pasó a ser de
  // otro negocio, no hace nada.
  const restoreItem = useCallback((businessId, item, index = 0) => {
    setCart((previous) => {
      if (previous.businessId && previous.businessId !== businessId && previous.items.length) {
        return previous;
      }
      const existing = previous.items.find((entry) => entry.key === item.key);
      const items = existing
        ? previous.items.map((entry) =>
            entry.key === item.key ? { ...entry, qty: Math.min(50, entry.qty + item.qty) } : entry
          )
        : [...previous.items.slice(0, index), item, ...previous.items.slice(index)];
      return { ...previous, businessId: previous.businessId || businessId, items };
    });
  }, []);

  const update = useCallback((patch) => {
    setCart((previous) => ({ ...previous, ...patch }));
  }, []);

  const clear = useCallback(() => setCart(emptyCart()), []);

  const count = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.qty, 0),
    [cart.items]
  );
  const subtotal = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.qty * item.price, 0),
    [cart.items]
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        addItem,
        setQty,
        removeItem,
        restoreItem,
        update,
        clear,
        count,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de CartProvider');
  return context;
}
