// CRUD de pedidos:
//   GET    /api/orders          mis pedidos (cliente) o los de mi negocio (vendedor)
//   GET    /api/orders/:id      un pedido
//   POST   /api/orders          enviar una solicitud (cliente)
//   PATCH  /api/orders/:id      cambiar el estado { status, reason, message } o marcar visto { seen: true }
//   DELETE /api/orders/:id      cancelar una solicitud pendiente (cliente)
import { Router } from 'express';
import mongoose from 'mongoose';
import { Business, Order, Product } from '../models.js';
import { fail, requireAuth, requireRole, wrap } from '../auth.js';
import { ACTIVE, EXPIRE_H, dayCheck, slotsFor } from '../rules.js';
import { digits } from './auth.js';

const router = Router();
router.use(requireAuth);

// Cambios de estado que puede hacer el vendedor: de → a.
const SELLER_MOVES = { aceptado: 'pendiente', rechazado: 'pendiente', listo: 'aceptado', entregado: 'listo' };
const STAMP = { aceptado: 'acceptedAt', rechazado: 'rejectedAt', listo: 'readyAt', entregado: 'deliveredAt', cancelado: 'cancelledAt' };

/** Las solicitudes que el negocio no respondió en 24 horas vencen. */
const expireOld = () =>
  Order.updateMany(
    { status: 'pendiente', expiresAt: { $lt: new Date() } },
    { $set: { status: 'vencido', expiredAt: new Date(), expiresAt: null, seenByClient: false } }
  );

/** El pedido, si el usuario es su cliente o el dueño del negocio. */
async function findOrder(req) {
  await expireOld();
  const order = mongoose.isValidObjectId(req.params.id) &&
    (await Order.findById(req.params.id).populate('business').populate('client', 'name phone email'));
  if (!order) fail(404, 'Pedido no encontrado.');
  const mine = req.user.role === 'seller'
    ? String(order.business?.owner) === String(req.user._id)
    : String(order.client?._id) === String(req.user._id);
  if (!mine) fail(403, 'Este pedido no es tuyo.');
  return order;
}

// Cada usuario ve solo lo suyo: el cliente sus pedidos; el vendedor los de su negocio.
router.get('/', wrap(async (req, res) => {
  await expireOld();
  if (req.user.role === 'seller' && !req.user.business) return res.json({ orders: [] });
  const orders = req.user.role === 'seller'
    ? await Order.find({ business: req.user.business }).sort({ date: 1, time: 1 }).populate('business').populate('client', 'name phone email')
    : await Order.find({ client: req.user._id }).sort({ createdAt: -1 }).populate('business');
  res.json({ orders });
}));

router.get('/:id', wrap(async (req, res) => {
  res.json({ order: await findOrder(req) });
}));

router.post('/', requireRole('client'), wrap(async (req, res) => {
  const { items: wanted, date, time, mode = 'local', pickupLocationId, deliveryAddressId } = req.body || {};
  const space = req.user.space || '';
  const business = mongoose.isValidObjectId(req.body?.business) && (await Business.findOne({ _id: req.body.business, space }));
  if (!business) fail(404, 'Negocio no encontrado.');
  if (!Array.isArray(wanted) || !wanted.length) fail(400, 'Tu carrito está vacío.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) fail(400, 'Elige la fecha de retiro.');
  if (!/^\d{2}:\d{2}$/.test(String(time))) fail(400, 'Elige la hora de retiro.');

  const clientName = String(req.body.clientName || req.user.name).trim();
  const clientPhone = digits(req.body.clientPhone || req.user.phone);
  if (!clientName) fail(400, 'Escribe quién recogerá el pedido.');
  if (!/^[67]\d{7}$/.test(clientPhone)) fail(400, 'Escribe un celular de 8 dígitos que empiece con 6 o 7.');

  // Precios y nombres salen de la base de datos, no de lo que manda el teléfono.
  const products = await Product.find({ business: business._id, active: true });
  const items = wanted.map((raw) => {
    const product = products.find((p) => String(p._id) === String(raw.product));
    if (!product) fail(400, 'Uno de los productos ya no está disponible.');
    const size = product.sizes.find((s) => s.label === raw.size) || (product.sizes.length === 1 && product.sizes[0]);
    if (!size) fail(400, `Elige un tamaño para ${product.name}.`);
    const qty = Math.min(50, Math.max(1, Number(raw.qty) || 1));
    return { product, qty, row: { product: product._id, name: product.name, size: size.label, qty, price: size.price, note: String(raw.note || '').slice(0, 120) } };
  });

  const orders = await Order.find({ business: business._id, status: { $in: [...ACTIVE, 'entregado'] } });
  const problem = dayCheck(business, date, items, orders);
  if (problem) return res.status(409).json({ error: problem, code: 'availability' });
  if (!slotsFor(business, date).includes(time)) return res.status(409).json({ error: 'Esa hora ya no está disponible. Elige otra.', code: 'slot' });

  let pickupLocation = null;
  let deliveryAddress = null;
  if (mode === 'delivery') {
    deliveryAddress = req.user.addresses.id(deliveryAddressId) || req.user.addresses[0];
    if (!deliveryAddress) fail(400, 'Agrega una dirección de entrega en tu perfil.');
  } else {
    pickupLocation = business.locations.id(pickupLocationId) || business.locations[0] || null;
  }

  // Cada espacio numera sus pedidos por separado.
  const last = await Order.findOne({ space }).sort({ number: -1 }).select('number');
  const order = await Order.create({
    space,
    number: (last?.number || 1000) + 1,
    client: req.user._id,
    clientName,
    clientPhone,
    business: business._id,
    items: items.map((i) => i.row),
    date,
    time,
    mode: mode === 'delivery' ? 'delivery' : 'local',
    pickupLocation: pickupLocation?.toObject?.() ?? null,
    deliveryAddress: deliveryAddress?.toObject?.() ?? null,
    expiresAt: new Date(Date.now() + EXPIRE_H * 3600 * 1000),
  });
  res.status(201).json({ order: await order.populate('business') });
}));

router.patch('/:id', wrap(async (req, res) => {
  const order = await findOrder(req);
  const isSeller = req.user.role === 'seller';
  const { status, seen } = req.body || {};

  if (seen) {
    order[isSeller ? 'seenBySeller' : 'seenByClient'] = true;
  }
  if (status) {
    if (!isSeller) fail(403, 'Solo el negocio cambia el estado del pedido.');
    if (SELLER_MOVES[status] !== order.status) {
      fail(409, order.status === 'pendiente' || status === 'aceptado' || status === 'rechazado'
        ? 'Este pedido ya fue respondido.'
        : 'Ese cambio no se puede hacer en este pedido.');
    }
    if (status === 'rechazado') {
      if (!String(req.body.reason || '').trim()) fail(400, 'Elige el motivo del rechazo.');
      order.reason = String(req.body.reason).trim();
      order.sellerMessage = String(req.body.message || '').slice(0, 200);
    }
    order.status = status;
    order[STAMP[status]] = new Date();
    order.expiresAt = null;
    order.seenBySeller = true;
    order.seenByClient = false;
  }
  await order.save();
  res.json({ order });
}));

router.delete('/:id', requireRole('client'), wrap(async (req, res) => {
  const order = await findOrder(req);
  if (order.status !== 'pendiente') fail(409, 'Solo puedes cancelar solicitudes pendientes.');
  order.status = 'cancelado';
  order.cancelledAt = new Date();
  order.expiresAt = null;
  order.seenBySeller = false;
  await order.save();
  res.json({ order });
}));

export default router;
