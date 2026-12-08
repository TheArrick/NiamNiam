// Negocios:
//   GET   /api/businesses              catálogo (?rubro=&q=), los más cercanos primero
//   GET   /api/businesses/mine         mi negocio, con sus productos (vendedor)
//   GET   /api/businesses/:id          negocio (id o slug) con sus productos
//   PATCH /api/businesses/:id          editar mi negocio (datos, horario, sucursales)
//   POST  /api/businesses/:id/availability  días y horas que se pueden elegir para un carrito
import { Router } from 'express';
import mongoose from 'mongoose';
import { Business, Order, Product } from '../models.js';
import { fail, requireAuth, requireRole, wrap } from '../auth.js';
import { ACTIVE, addDays, available, dayCheck, hoursOn, slotsFor } from '../rules.js';
import { digits, uniqueSlug } from './auth.js';
import { spaceOf } from '../space.js';

const router = Router();
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Un negocio aparece en el catálogo cuando tiene al menos un producto. */
export const visibleIds = (space = '') => Product.distinct('business', { active: true, space });

/* ---------- rutas ---------- */
router.get('/', wrap(async (req, res) => {
  const space = spaceOf(req);
  const filter: any = { space, _id: { $in: await visibleIds(space) } };
  if (req.query.rubro && req.query.rubro !== 'Todos') filter.rubro = req.query.rubro;
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), 'i');
  const businesses = await Business.find(filter).sort({ distanceKm: 1 });
  res.json({ businesses });
}));

router.get('/mine', requireAuth, requireRole('seller'), wrap(async (req, res) => {
  const business = await Business.findById(req.user.business);
  if (!business) fail(404, 'Aún no tienes un negocio.');
  const products = await Product.find({ business: business._id, active: true }).sort({ createdAt: 1 });
  res.json({ business, products, visible: products.length > 0 });
}));

/** Negocio por id o slug, solo dentro del espacio de quien lo pide. */
async function findBusiness(idOrSlug, space = '') {
  const business = mongoose.isValidObjectId(idOrSlug)
    ? await Business.findOne({ _id: idOrSlug, space })
    : await Business.findOne({ slug: String(idOrSlug).toLowerCase(), space });
  if (!business) fail(404, 'Negocio no encontrado.');
  return business;
}

router.get('/:id', wrap(async (req, res) => {
  const business = await findBusiness(req.params.id, spaceOf(req));
  const products = await Product.find({ business: business._id, active: true }).sort({ recommended: -1, createdAt: 1 });
  res.json({ business, products });
}));

router.patch('/:id', requireAuth, requireRole('seller'), wrap(async (req, res) => {
  const business = await findBusiness(req.params.id, spaceOf(req));
  if (String(business.owner) !== String(req.user._id)) fail(403, 'No puedes editar este negocio.');
  const body = req.body || {};

  if (body.name !== undefined) {
    if (!String(body.name).trim()) fail(400, 'Escribe el nombre del negocio.');
    business.name = String(body.name).trim();
    business.slug = await uniqueSlug(body.name, business._id, business.space || '');
  }
  if (body.phone !== undefined) business.phone = digits(body.phone);
  for (const key of ['rubro', 'description', 'art', 'photo', 'week', 'exceptions', 'categories']) {
    if (body[key] !== undefined) business[key] = body[key];
  }
  if (Array.isArray(body.locations)) {
    const locations = body.locations.filter((l) => String(l.name || '').trim());
    if (!locations.length) fail(400, 'El negocio necesita al menos una sucursal.');
    business.locations = locations.map(({ id, ...l }) => (id ? { ...l, _id: id } : l));
    // La primera sucursal es la dirección principal del negocio.
    Object.assign(business, {
      address: locations[0].address || '',
      zone: locations[0].zone || '',
      reference: locations[0].reference || '',
      pin: locations[0].pin || business.pin,
      geo: locations[0].geo || business.geo,
    });
  }
  await business.save();
  res.json({ business });
}));

router.post('/:id/availability', wrap(async (req, res) => {
  const business = await findBusiness(req.params.id, spaceOf(req));
  const wanted = Array.isArray(req.body?.items) ? req.body.items : [];
  const products = await Product.find({
    _id: { $in: wanted.map((i) => i.product).filter(mongoose.isValidObjectId) },
    business: business._id,
  });
  const items = wanted
    .map((i) => ({ product: products.find((p) => String(p._id) === String(i.product)), qty: Math.max(1, Number(i.qty) || 1) }))
    .filter((i) => i.product);
  const orders = await Order.find({ business: business._id, status: { $in: [...ACTIVE, 'entregado'] } });

  const days = Math.min(Math.max(Number(req.body?.days) || 60, 1), 90);
  const calendar = [];
  for (let n = 0; n < days; n += 1) {
    const date = addDays(n);
    const reason = items.length
      ? dayCheck(business, date, items, orders)
      : !hoursOn(business, date) ? 'El negocio no atiende ese día.' : !slotsFor(business, date).length ? 'Ya no quedan horarios para ese día.' : null;
    calendar.push({
      date,
      ok: !reason,
      reason,
      hours: hoursOn(business, date),
      slots: slotsFor(business, date),
      available: items.map(({ product }) => ({ product: String(product._id), left: available(product, date, orders), usesStock: product.ready })),
    });
  }
  res.json({ calendar, nextAvailable: calendar.find((d) => d.ok)?.date || null });
}));

export default router;
