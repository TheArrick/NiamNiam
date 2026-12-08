// Datos de ejemplo de la app. seedSpace(space) borra un espacio y lo vuelve a
// crear como nuevo; lo usan `npm run seed` (espacio '') y space.ts (la copia de
// cada visitante).
import raw from '../seed/raw.json' with { type: 'json' };
import { Business, Order, Product, User } from '../models.js';
import { addDays, diffDays, hoursOn } from '../rules.js';
import { uniqueSlug } from '../routes/auth.js';

export const DEMO_PASSWORD = 'namnam123';
// bcrypt es lento a propósito: el hash de la contraseña de prueba se calcula una vez.
let demoHash = '';
const demoPasswordHash = () => (demoHash ||= User.hashPassword(DEMO_PASSWORD));

/** Cuentas de prueba: las mismas en cada copia (el correo es único por espacio). */
export const DEMO_EMAILS = { client: 'mayra@correo.com', seller: 'vendedor@namnam.com' };

function parseWhen(text) {
  if (!text) return null;
  const trimmed = String(text).trim();
  let match = /^Hoy,\s*(\d{1,2}):(\d{2})$/i.exec(trimmed);
  if (match) {
    const date = new Date();
    date.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return date;
  }
  match = /^Ayer,\s*(\d{1,2}):(\d{2})$/i.exec(trimmed);
  if (match) {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    date.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return date;
  }
  match = /^Hace\s+(\d+)\s+d[ií]as?$/i.exec(trimmed);
  if (match) {
    const date = new Date();
    date.setDate(date.getDate() - Number(match[1]));
    date.setHours(12, 0, 0, 0);
    return date;
  }
  return null;
}

/** Borra los datos de un espacio y crea los de ejemplo. Devuelve un resumen. */
export async function seedSpace(space = '') {
  const scope = { space };
  await Promise.all([
    User.deleteMany(scope),
    Business.deleteMany(scope),
    Product.deleteMany(scope),
    Order.deleteMany(scope),
  ]);

  const emails = DEMO_EMAILS;
  const client = await User.create({
    space,
    name: 'Mayra Jaldin',
    email: emails.client,
    passwordHash: demoPasswordHash(),
    role: 'client',
    phone: '72238188',
    allergies: ['Maní'],
    addresses: [
      {
        name: 'Casa',
        address: 'Calle Jordán 123',
        zone: 'Centro',
        reference: 'Puerta verde, segundo piso',
        pin: [36, 54],
      },
      {
        name: 'Trabajo',
        address: 'Av. Ballivián 555',
        zone: 'Cala Cala',
        reference: 'Edificio Torres, piso 4',
        pin: [62, 28],
      },
    ],
  });

  const seller = await User.create({
    space,
    name: 'Ana Quispe',
    email: emails.seller,
    passwordHash: demoPasswordHash(),
    role: 'seller',
    phone: '60781562',
  });

  // Negocios y productos se insertan en bloque: la copia de cada visitante se
  // crea en su primera visita y así tarda poco.
  const businessByKey = new Map();
  const businessDocs = [];
  for (const source of raw.businesses as any[]) {
    const business = new Business({
      space,
      owner: source.id === 'dh' ? seller._id : null,
      name: source.name,
      slug: source.slug || (await uniqueSlug(source.name, null, space)),
      rubro: source.rubro,
      phone: source.phone,
      email: `hola+${source.slug}@namnam.com`,
      distanceKm: source.km,
      address: source.addr,
      zone: source.zona,
      reference: source.ref,
      pin: source.pin,
      art: source.art,
      week: source.week,
      exceptions: Object.entries(source.exc || {}).map(([offset, hours]: [string, any]) => ({
        date: addDays(Number(offset)),
        closed: !hours,
        hours: hours || [],
      })),
      locations: (source.locs || []).map((location) => ({
        name: location.name,
        address: location.addr,
        zone: location.zona,
        reference: location.ref,
        pin: location.pin,
      })),
      categories: [],
    });
    businessByKey.set(source.id, business);
    businessDocs.push(business);
  }
  await Business.insertMany(businessDocs);

  seller.business = businessByKey.get('dh')._id;
  await seller.save();

  const productByKey = new Map();
  const productDocs = [];
  for (const source of raw.products as any[]) {
    const ready = source.listo ?? !(source.antic > 0);
    const leadDays = source.antic > 0 ? source.antic : 1;
    const product = new Product({
      space,
      business: businessByKey.get(source.biz)._id,
      category: source.cat,
      name: source.name,
      description: source.desc,
      sizes: source.sizes.map(([label, price]) => ({ label, price })),
      ready,
      madeToOrder: true,
      leadDays,
      dailyStock: source.daily ?? 0,
      allergens: source.alg || [],
      art: source.art,
      recommended: Boolean(source.rec),
      active: true,
    });
    productByKey.set(source.id, product);
    productDocs.push(product);
  }
  await Product.insertMany(productDocs);

  const clientPhones = {
    'Mayra Jaldin': '72238188',
    'Jorge Rojas': '69452070',
    'Luis Mendoza': '60781562',
    'Carla Paz': '72238188',
    'Gabriel Ríos': '69452070',
    'Rocío Fernández': '60781562',
    'Daniela Soto': '72238188',
    'Ana Vargas': '69452070',
  };

  const now = Date.now();
  const orderDocs = (raw.orders as any[])
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((source) => {
      const business = businessByKey.get(source.biz);
      let date = addDays(source.dayOffset);
      if (diffDays(date) >= 0) {
        let guard = 0;
        while (!hoursOn(business, date) && guard < 7) {
          date = addDays(1, date);
          guard += 1;
        }
      }
      // "Hoy, 10:10" nunca queda en el futuro aunque el seed se cargue temprano.
      const when = (text) => {
        const parsed = parseWhen(text);
        return parsed && parsed.getTime() > now ? new Date(now - 5 * 60 * 1000) : parsed;
      };
      const created = when(source.sent) || new Date(now);
      const accepted = when(source.accepted);
      const readyAt = when(source.ready);
      const deliveredAt =
        source.status === 'entregado'
          ? new Date((accepted || created).getTime() + 3600 * 1000)
          : null;
      const rejectedAt =
        source.status === 'rechazado'
          ? new Date(created.getTime() + 7200 * 1000)
          : null;
      const expiredAt =
        source.status === 'vencido'
          ? new Date(created.getTime() + 24 * 3600 * 1000)
          : null;

      return {
        space,
        number: source.id,
        client: source.client === 'Mayra Jaldin' ? client._id : null,
        clientName: source.client,
        clientPhone: clientPhones[source.client] || '72238188',
        business: business._id,
        items: source.items.map((item) => {
          const product = productByKey.get(item.pid);
          return {
            product: product._id,
            name: product.name,
            size: item.size,
            qty: item.qty,
            price: item.price,
            note: item.note || '',
          };
        }),
        date,
        time: source.time,
        mode: source.mode === 'domicilio' ? 'delivery' : 'local',
        status: source.status,
        reason: source.reason || '',
        sellerMessage: source.msg || '',
        pickupLocation: business.locations?.[0]
          ? {
              name: business.locations[0].name,
              address: business.locations[0].address,
              zone: business.locations[0].zone,
              reference: business.locations[0].reference,
              pin: business.locations[0].pin,
            }
          : null,
        deliveryAddress:
          source.mode === 'domicilio'
            ? {
                name: 'Casa',
                address: 'Calle Jordán 123',
                zone: 'Centro',
                reference: '',
                pin: [36, 54],
              }
            : null,
        // Las solicitudes pendientes tienen siempre 24 h desde que se cargan los
        // datos, para que no venzan a mitad de una sesión de prueba.
        expiresAt:
          source.status === 'pendiente'
            ? new Date(Math.max(created.getTime(), now) + 24 * 3600 * 1000)
            : null,
        acceptedAt: accepted,
        readyAt,
        deliveredAt,
        rejectedAt,
        expiredAt,
        seenBySeller: !source.unread,
        seenByClient: true,
        createdAt: created,
        updatedAt: created,
      };
    });

  await Order.insertMany(orderDocs, { timestamps: false });

  return {
    businesses: raw.businesses.length,
    products: raw.products.length,
    orders: raw.orders.length,
    emails,
  };
}
