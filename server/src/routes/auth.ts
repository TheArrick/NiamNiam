// CRUD de usuario con JWT:
//   POST   /api/auth/register   crear cuenta (y su negocio si es vendedor)
//   POST   /api/auth/login      ingresar → { token, user }
//   GET    /api/users/me        mis datos
//   PATCH  /api/users/me        editar datos, contraseña, alergias y direcciones
//   DELETE /api/users/me        borrar mi cuenta
import { Router } from 'express';
import { RUBROS } from '../config.js';
import { Business, Order, Product, User } from '../models.js';
import { fail, requireAuth, signToken, wrap } from '../auth.js';
import { spaceOf } from '../space.js';

const router = Router();

export const digits = (value) => String(value || '').replace(/\D/g, '').slice(0, 8);
const checkEmail = (email) => {
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) fail(400, 'Escribe un correo válido.');
};
const checkPhone = (phone) => {
  if (!/^[67]\d{7}$/.test(phone)) fail(400, 'Escribe un celular de 8 dígitos que empiece con 6 o 7.');
};
const checkPassword = (password) => {
  if (String(password || '').length < 8) fail(400, 'La contraseña debe tener al menos 8 caracteres.');
};

export function slugify(value) {
  return String(value).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'negocio';
}
/** Slug libre dentro del espacio (cada espacio de prueba tiene su propia Dulce Hogar). */
export async function uniqueSlug(name, exceptId = null, space = '') {
  const base = slugify(name);
  for (let i = 1; ; i += 1) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const found = await Business.findOne({ slug, space, _id: { $ne: exceptId } });
    if (!found) return slug;
  }
}

/** Usuario con su negocio, como lo espera la app. */
export const userJSON = async (user) => (await user.populate('business')).toJSON();

router.post('/auth/register', wrap(async (req, res) => {
  const { role, name, password, businessName, rubro } = req.body || {};
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = digits(req.body?.phone || req.body?.businessPhone);

  if (!['client', 'seller'].includes(role)) fail(400, 'Elige cómo vas a usar Ñam Ñam.');
  if (!String(name || '').trim()) fail(400, 'Escribe tu nombre.');
  checkEmail(email);
  checkPassword(password);
  checkPhone(phone);
  if (role === 'seller' && !String(businessName || '').trim()) fail(400, 'Escribe el nombre del negocio.');
  // La cuenta nueva vive en la copia de datos de este navegador.
  const space = spaceOf(req);
  if (await User.exists({ email, space })) fail(409, 'Ya existe una cuenta con ese correo.');

  const user = new User({ space, name: String(name).trim(), email, phone, role, passwordHash: User.hashPassword(password) });
  if (role === 'seller') {
    const business = await Business.create({
      space,
      owner: user._id,
      name: String(businessName).trim(),
      slug: await uniqueSlug(businessName, null, space),
      rubro: RUBROS.includes(rubro) ? rubro : 'Otro',
      phone,
      email,
      locations: [{ name: 'Local principal' }],
    });
    user.business = business._id;
  }
  await user.save();
  res.status(201).json({ token: signToken(user), user: await userJSON(user) });
}));

router.post('/auth/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  // Primero la cuenta de la copia de este navegador (mayra@correo.com de cada
  // visitante); si no existe ahí, una cuenta de los datos de antes de los espacios.
  const space = spaceOf(req);
  const user = (await User.findOne({ email, space })) || (space ? await User.findOne({ email, space: '' }) : null);
  if (!user || !user.checkPassword(String(req.body?.password || ''))) {
    fail(401, 'El correo o la contraseña no son correctos.');
  }
  res.json({ token: signToken(user), user: await userJSON(user) });
}));

router.get('/users/me', requireAuth, wrap(async (req, res) => {
  res.json({ user: await userJSON(req.user) });
}));

router.patch('/users/me', requireAuth, wrap(async (req, res) => {
  const body = req.body || {};
  const user = req.user;

  if (body.name !== undefined) {
    if (!String(body.name).trim()) fail(400, 'Escribe tu nombre.');
    user.name = String(body.name).trim();
  }
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    checkEmail(email);
    if (await User.exists({ email, space: user.space || '', _id: { $ne: user._id } })) fail(409, 'Ya existe una cuenta con ese correo.');
    user.email = email;
  }
  if (body.phone !== undefined) {
    checkPhone(digits(body.phone));
    user.phone = digits(body.phone);
  }
  if (body.password !== undefined) {
    if (!user.checkPassword(String(body.currentPassword || ''))) fail(400, 'Tu contraseña actual no es correcta.');
    checkPassword(body.password);
    user.passwordHash = User.hashPassword(body.password);
  }
  if (Array.isArray(body.allergies)) user.allergies = body.allergies.map(String);
  // Las direcciones se mandan completas; las que traen id conservan su id.
  if (Array.isArray(body.addresses)) {
    if (body.addresses.some((a) => !String(a.address || '').trim())) fail(400, 'La dirección es obligatoria.');
    user.addresses = body.addresses.map(({ id, ...a }) => (id ? { ...a, _id: id } : a));
  }
  await user.save();
  res.json({ user: await userJSON(user) });
}));

// Borra la cuenta. Si es vendedor, también su negocio y sus productos.
// Los pedidos quedan guardados (son el historial del otro lado).
router.delete('/users/me', requireAuth, wrap(async (req, res) => {
  const user = req.user;
  if (user.business) {
    await Product.deleteMany({ business: user.business });
    await Business.deleteOne({ _id: user.business });
  }
  await Order.updateMany({ client: user._id }, { $set: { client: null } });
  await user.deleteOne();
  res.json({ ok: true });
}));

export default router;
