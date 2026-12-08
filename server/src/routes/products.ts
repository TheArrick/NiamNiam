// CRUD de productos:
//   GET    /api/products?q=&type=&sort=&maxPrice=   buscar productos o negocios
//   GET    /api/products/:id        detalle (con su negocio)
//   POST   /api/products            crear (vendedor)
//   PATCH  /api/products/:id        editar, incluido el stock de un día (stockByDay)
//   DELETE /api/products/:id        eliminar
import { Router } from 'express';
import mongoose from 'mongoose';
import { Business, Product } from '../models.js';
import { fail, requireAuth, requireRole, wrap } from '../auth.js';
import { visibleIds } from './businesses.js';
import { spaceOf } from '../space.js';

const router = Router();
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fromPrice = (p) => Math.min(...p.sizes.map((s) => s.price));

/** Toma del cuerpo solo los campos del producto, ya limpios y validados. */
function productFields(body) {
  const sizes = (body.sizes || [])
    .map((s) => ({ label: String(s.label || '').trim(), price: Number(s.price) }))
    .filter((s) => s.label && s.price >= 0);
  const ready = Boolean(body.ready);
  const madeToOrder = body.madeToOrder !== false;
  if (!String(body.name || '').trim()) fail(400, 'Escribe el nombre del producto.');
  if (!sizes.length) fail(400, 'Agrega al menos un tamaño o presentación con su precio.');
  if (!ready && !madeToOrder) fail(400, 'Elige si está listo en tienda, por encargo o ambos.');
  return {
    category: body.category || 'Postres',
    name: String(body.name).trim(),
    description: body.description || '',
    sizes,
    ready,
    madeToOrder,
    leadDays: madeToOrder ? Math.max(ready ? 0 : 1, Number(body.leadDays) || 0) : 0,
    dailyStock: ready ? Math.max(0, Number(body.dailyStock) || 0) : 0,
    stockByDay: body.stockByDay || {},
    allergens: (body.allergens || []).map(String),
    art: body.art || 'default',
    photo: body.photo || '',
    recommended: Boolean(body.recommended),
  };
}

async function myProduct(req) {
  const product = mongoose.isValidObjectId(req.params.id) && (await Product.findById(req.params.id));
  if (!product || !product.active) fail(404, 'Producto no encontrado.');
  if (String(product.business) !== String(req.user.business)) fail(403, 'Este producto no es de tu negocio.');
  return product;
}

router.get('/', wrap(async (req, res) => {
  const { q = '', type = 'products', sort = 'cercano', maxPrice } = req.query;
  const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
  const space = spaceOf(req);
  const visible = await visibleIds(space);

  if (type === 'businesses') {
    // Negocios por su nombre o rubro, o porque venden algo que coincide.
    const selling = await Product.distinct('business', { active: true, space, $or: [{ name: rx }, { category: rx }] });
    const businesses = await Business.find({ space, _id: { $in: visible }, $or: [{ name: rx }, { rubro: rx }, { _id: { $in: selling } }] });
    return res.json({ businesses: businesses.sort((a, b) => a.distanceKm - b.distanceKm) });
  }

  let products = await Product.find({ active: true, space, business: { $in: visible }, $or: [{ name: rx }, { category: rx }, { description: rx }] }).populate('business');
  if (maxPrice) products = products.filter((p) => fromPrice(p) <= Number(maxPrice));
  const results = products.map((p) => p.toJSON());
  if (sort === 'barato') results.sort((a, b) => fromPrice(a) - fromPrice(b));
  else if (sort === 'caro') results.sort((a, b) => fromPrice(b) - fromPrice(a));
  else results.sort((a, b) => a.business.distanceKm - b.business.distanceKm);
  res.json({ products: results });
}));

router.get('/:id', wrap(async (req, res) => {
  const product = mongoose.isValidObjectId(req.params.id) &&
    (await Product.findOne({ _id: req.params.id, space: spaceOf(req) }).populate('business'));
  if (!product || !product.active || !product.business) fail(404, 'Producto no encontrado.');
  res.json({ product });
}));

router.post('/', requireAuth, requireRole('seller'), wrap(async (req, res) => {
  if (!req.user.business) fail(403, 'Primero crea tu negocio.');
  const product = await Product.create({ ...productFields(req.body || {}), business: req.user.business, space: req.user.space || '' });
  res.status(201).json({ product });
}));

router.patch('/:id', requireAuth, requireRole('seller'), wrap(async (req, res) => {
  const product = await myProduct(req);
  Object.assign(product, productFields({ ...product.toObject(), ...req.body }));
  product.markModified('stockByDay');
  await product.save();
  res.json({ product });
}));

// Se marca como inactivo: los pedidos que ya lo incluyen lo siguen mostrando.
router.delete('/:id', requireAuth, requireRole('seller'), wrap(async (req, res) => {
  const product = await myProduct(req);
  product.active = false;
  await product.save();
  res.json({ ok: true });
}));

export default router;
