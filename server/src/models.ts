import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const { Schema, model } = mongoose;
const ObjectId = Schema.Types.ObjectId;

// Todas las respuestas usan "id" en vez de "_id" y nunca incluyen la contraseña.
const toJSON = {
  virtuals: true,
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.passwordHash;
    delete ret.owner; // quién es dueño de un negocio no se publica
    return ret;
  },
};
const opts: any = { timestamps: true, toJSON };

// Un lugar en el mapa: dirección de cliente, sucursal o punto de retiro/entrega.
const place = {
  name: { type: String, default: '' },
  address: { type: String, default: '' },
  zone: { type: String, default: '' },
  reference: { type: String, default: '' },
  pin: { type: [Number], default: [50, 50] }, // datos antiguos: punto en % del dibujo
  geo: { lat: Number, lng: Number }, // punto real en el mapa (OpenStreetMap)
};
const placeSchema = new Schema(place, { toJSON });

// Espacio de datos: cada visitante de la app publicada trabaja en su propia
// copia de los datos de ejemplo ('v…', ver space.ts). '' son los datos de antes
// de los espacios y los que carga `npm run seed`.
const space = { type: String, default: '', index: true };

/* ---------- Usuario (cliente o vendedor) ---------- */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['client', 'seller'], required: true },
    phone: { type: String, default: '' },
    allergies: { type: [String], default: [] },
    addresses: { type: [placeSchema], default: [] },
    business: { type: ObjectId, ref: 'Business' },
    space,
  },
  opts
);
// Cada copia tiene su propia mayra@correo.com: el correo es único dentro del espacio.
userSchema.index({ space: 1, email: 1 }, { unique: true });
userSchema.methods.checkPassword = function (password: string) {
  return bcrypt.compareSync(password, this.passwordHash);
};
userSchema.statics.hashPassword = (password: string) => bcrypt.hashSync(password, 10);
export const User: any = model('User', userSchema);

/* ---------- Negocio ---------- */
const businessSchema = new Schema(
  {
    owner: { type: ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true },
    rubro: { type: String, default: 'Otro' },
    description: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    distanceKm: { type: Number, default: 1.5 },
    ...place,
    art: { type: String, default: 'default' }, // ilustración si no hay foto
    photo: { type: String, default: '' }, // foto comprimida (data URL)
    // Horario semanal: { "0": null (domingo cerrado), "1": ["08:00", "20:00"], ... }
    week: {
      type: Schema.Types.Mixed,
      default: { 0: null, 1: ['09:00', '19:00'], 2: ['09:00', '19:00'], 3: ['09:00', '19:00'], 4: ['09:00', '19:00'], 5: ['09:00', '19:00'], 6: ['09:00', '19:00'] },
    },
    // Días especiales: cerrado u otro horario.
    exceptions: { type: [{ _id: false, date: String, closed: Boolean, hours: [String] }], default: [] },
    locations: { type: [placeSchema], default: [] }, // sucursales
    categories: { type: [String], default: [] }, // categorías propias del negocio
    space,
  },
  opts
);
businessSchema.index({ space: 1, slug: 1 }, { unique: true });
export const Business: any = model('Business', businessSchema);

/* ---------- Producto ---------- */
const productSchema = new Schema(
  {
    business: { type: ObjectId, ref: 'Business', required: true, index: true },
    category: { type: String, default: 'Postres' },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    sizes: { type: [{ _id: false, label: String, price: Number }], default: [] },
    ready: { type: Boolean, default: false }, // listo en tienda (con stock diario)
    madeToOrder: { type: Boolean, default: true }, // por encargo
    leadDays: { type: Number, default: 1 }, // anticipación del encargo
    dailyStock: { type: Number, default: 0 },
    stockByDay: { type: Schema.Types.Mixed, default: {} }, // { "2026-12-09": 2 } cambia el stock de un día
    allergens: { type: [String], default: [] },
    art: { type: String, default: 'default' },
    photo: { type: String, default: '' }, // foto comprimida (data URL)
    recommended: { type: Boolean, default: false },
    active: { type: Boolean, default: true }, // false = eliminado (los pedidos viejos lo siguen nombrando)
    space,
  },
  opts
);
export const Product: any = model('Product', productSchema);

/* ---------- Pedido ---------- */
export const STATUSES = ['pendiente', 'aceptado', 'listo', 'entregado', 'rechazado', 'cancelado', 'vencido'];
const orderSchema = new Schema(
  {
    number: { type: Number, required: true },
    client: { type: ObjectId, ref: 'User', default: null },
    clientName: { type: String, required: true },
    clientPhone: { type: String, default: '' },
    business: { type: ObjectId, ref: 'Business', required: true, index: true },
    items: [{ _id: false, product: { type: ObjectId, ref: 'Product' }, name: String, size: String, qty: Number, price: Number, note: String }],
    date: { type: String, required: true }, // "2026-12-09"
    time: { type: String, required: true }, // "16:30"
    mode: { type: String, enum: ['local', 'delivery'], default: 'local' },
    status: { type: String, enum: STATUSES, default: 'pendiente' },
    reason: { type: String, default: '' }, // motivo del rechazo
    sellerMessage: { type: String, default: '' },
    pickupLocation: { type: placeSchema, default: null },
    deliveryAddress: { type: placeSchema, default: null },
    expiresAt: { type: Date, default: null }, // el negocio tiene 24 h para responder
    acceptedAt: Date,
    readyAt: Date,
    deliveredAt: Date,
    rejectedAt: Date,
    cancelledAt: Date,
    expiredAt: Date,
    seenBySeller: { type: Boolean, default: false },
    seenByClient: { type: Boolean, default: true },
    space,
  },
  opts
);
// El número de pedido se repite en cada espacio (todos tienen su N.° 1042).
orderSchema.index({ space: 1, number: 1 }, { unique: true });
orderSchema.virtual('total').get(function (this: any) {
  return (this.items || []).reduce((sum, item) => sum + item.qty * item.price, 0);
});
export const Order: any = model('Order', orderSchema);

/* ---------- Espacio de un visitante (para crearlo una vez y borrarlo si se abandona) ---------- */
const spaceSchema = new Schema({
  _id: { type: String },
  lastSeen: { type: Date, default: Date.now, index: true },
}, { timestamps: true, versionKey: false });
export const Space: any = model('Space', spaceSchema);
