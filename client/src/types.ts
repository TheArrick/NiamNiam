export type Role = 'client' | 'seller';

export interface Address {
  id: string;
  name: string;
  address: string;
  zone: string;
  reference: string;
  pin: number[];
}

export type Week = Record<string, [string, string] | null>;

export interface Exception {
  id?: string;
  date: string;
  closed: boolean;
  hours: string[];
}

export interface Location {
  id: string;
  name: string;
  address: string;
  zone: string;
  reference: string;
  pin: number[];
}

export interface Business {
  id: string;
  owner?: string;
  name: string;
  slug: string;
  rubro: string;
  description: string;
  phone: string;
  email: string;
  distanceKm: number;
  photo?: string;
  address: string;
  zone: string;
  reference: string;
  pin: number[];
  art: string;
  week: Week;
  exceptions: Exception[];
  locations: Location[];
  categories: string[];
}

export interface Size {
  label: string;
  price: number;
}

export interface Product {
  id: string;
  business: Business | string;
  category: string;
  name: string;
  description: string;
  sizes: Size[];
  ready: boolean;
  madeToOrder: boolean;
  leadDays: number;
  dailyStock: number;
  photo?: string;
  stockByDay?: Record<string, number>;
  allergens: string[];
  art: string;
  recommended: boolean;
  active: boolean;
}

export interface OrderItem {
  product: string;
  name: string;
  size: string;
  qty: number;
  price: number;
  note: string;
}

export type OrderStatus =
  | 'pendiente'
  | 'aceptado'
  | 'listo'
  | 'entregado'
  | 'rechazado'
  | 'cancelado'
  | 'vencido';

export interface Place {
  name: string;
  address: string;
  zone: string;
  reference: string;
  pin: number[];
}

export interface Order {
  id: string;
  number: number;
  client: string | { id: string; name: string; phone?: string; email?: string };
  clientName: string;
  clientPhone: string;
  business: Business;
  items: OrderItem[];
  date: string;
  time: string;
  mode: 'local' | 'delivery';
  status: OrderStatus;
  reason: string;
  sellerMessage: string;
  pickupLocation?: Place | null;
  deliveryAddress?: Place | null;
  expiresAt?: string | null;
  acceptedAt?: string | null;
  readyAt?: string | null;
  deliveredAt?: string | null;
  rejectedAt?: string | null;
  cancelledAt?: string | null;
  expiredAt?: string | null;
  seenBySeller: boolean;
  seenByClient: boolean;
  createdAt: string;
  total?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string;
  allergies: string[];
  addresses: Address[];
  business?: Business | null;
}

export interface CalendarDay {
  date: string;
  ok: boolean;
  reason?: string | null;
  slots: string[];
  hours: [string, string] | null;
  available: { product: string; left: number; usesStock: boolean }[];
}

export interface Availability {
  calendar: CalendarDay[];
  nextAvailable: string | null;
  now: string;
}
