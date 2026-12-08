// Una copia de los datos de ejemplo por visitante.
//
// La app es un prototipo para pruebas de usabilidad: varias personas la usan a
// la vez desde la versión publicada, como cliente o como vendedor, y cada una
// necesita los datos como nuevos (su pedido N.° 1042 pendiente, su sábado
// abierto…). El navegador guarda un id propio ('v' + letras y números) y lo
// manda en la cabecera X-Namnam-Space. La primera vez que llega un id nuevo se
// crea su copia; las copias que nadie usa en 2 días se borran solas.
import { Business, Order, Product, Space, User } from './models.js';
import { seedSpace } from './demo/seed.js';

const VISITOR = /^v[a-z0-9]{8,32}$/;
export const isVisitorSpace = (value) => VISITOR.test(String(value || ''));

const KEEP_DAYS = 2;
const TOUCH_EVERY = 60 * 60 * 1000; // lastSeen se actualiza como mucho cada hora

/** Espacio que manda la app; vacío si no viene o no es válido. */
export const spaceFromHeader = (req) => {
  const value = String(req.headers['x-namnam-space'] || '').trim().toLowerCase();
  return isVisitorSpace(value) ? value : '';
};

/** Con sesión manda el espacio del usuario; sin sesión, el del navegador. */
export const spaceOf = (req) => (req.user ? req.user.space || '' : spaceFromHeader(req));

// Espacios ya listos en este proceso → última vez que se marcó lastSeen.
const ready = new Map<string, number>();
// Una sola creación a la vez por espacio (la app pide varias cosas juntas al abrir).
const creating = new Map<string, Promise<void>>();

async function create(space: string) {
  // Se crea si es nuevo, y también si quedó registrado pero sin datos (por
  // ejemplo, porque alguien vació la base con un seed de una versión anterior).
  const listed = await Space.exists({ _id: space });
  if (listed && (await User.exists({ space }))) return;
  try {
    await seedSpace(space);
  } catch (error: any) {
    // 11000 = registro repetido: quedaron índices únicos globales de antes de
    // los espacios (un seed viejo los vuelve a crear). Se corrigen y se reintenta.
    if (error?.code !== 11000) throw error;
    console.warn('Índices viejos al crear un espacio; corrigiendo y reintentando.');
    await migrateSpaces();
    await seedSpace(space);
  }
  await Space.updateOne({ _id: space }, { $set: { lastSeen: new Date() } }, { upsert: true });
}

/** Middleware: deja lista la copia del visitante antes de atender la ruta. */
export async function ensureSpace(req, _res, next) {
  try {
    const space = spaceOf(req);
    if (!space || !isVisitorSpace(space)) return next();
    const seen = ready.get(space);
    if (seen === undefined) {
      if (!creating.has(space)) {
        creating.set(space, create(space).finally(() => creating.delete(space)));
      }
      await creating.get(space);
      ready.set(space, Date.now());
      cleanupSoon();
    } else if (Date.now() - seen > TOUCH_EVERY) {
      ready.set(space, Date.now());
      Space.updateOne({ _id: space }, { $set: { lastSeen: new Date() } }).catch(() => {});
      cleanupSoon();
    }
    next();
  } catch (error) {
    next(error);
  }
}

/** Borra las copias que nadie usó en los últimos días. */
export async function cleanupSpaces(days = KEEP_DAYS) {
  const old = await Space.find({ lastSeen: { $lt: new Date(Date.now() - days * 864e5) } }).select('_id').lean();
  const ids = old.map((s: any) => s._id);
  if (!ids.length) return 0;
  const scope = { space: { $in: ids } };
  await Promise.all([User, Business, Product, Order].map((model) => model.deleteMany(scope)));
  await Space.deleteMany({ _id: { $in: ids } });
  ids.forEach((id) => ready.delete(id));
  return ids.length;
}

// Como mucho una limpieza cada 6 horas, aprovechando el tráfico normal.
let lastCleanup = 0;
function cleanupSoon() {
  if (Date.now() - lastCleanup < 6 * 3600 * 1000) return;
  lastCleanup = Date.now();
  cleanupSpaces().catch((error) => console.error('Limpieza de espacios:', error.message));
}

/**
 * Se corre al arrancar: los datos de antes de los espacios pasan al espacio ''
 * y los índices únicos globales (correo, slug, número de pedido) se cambian por
 * los nuevos, que son por espacio.
 */
export async function migrateSpaces() {
  const missing = { space: { $exists: false } };
  await Promise.all([User, Business, Product, Order].map((model) => model.updateMany(missing, { $set: { space: '' } })));
  await Promise.all([User.syncIndexes(), Business.syncIndexes(), Order.syncIndexes(), Product.createIndexes(), Space.createIndexes()]);
}
