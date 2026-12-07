import jwt from 'jsonwebtoken';
import { JWT_EXPIRES, JWT_SECRET } from './config.js';
import { User } from './models.js';

/** Error con código HTTP: el manejador de app.ts lo convierte en { error }. */
export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

/** Para rutas async: cualquier error (o fail) va al manejador de errores. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES } as any);

/** Exige "Authorization: Bearer <token>" y deja el usuario en req.user. */
export const requireAuth = wrap(async (req, _res, next) => {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) fail(401, 'Inicia sesión para continuar.');
  let payload: any;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    fail(401, 'Tu sesión venció. Vuelve a ingresar.');
  }
  req.user = await User.findById(payload.sub);
  if (!req.user) fail(401, 'Tu sesión venció. Vuelve a ingresar.');
  next();
});

export const requireRole = (role: 'client' | 'seller') => (req, _res, next) => {
  if (req.user?.role !== role) return next(Object.assign(new Error('No tienes permiso para esta acción.'), { status: 403 }));
  next();
};
