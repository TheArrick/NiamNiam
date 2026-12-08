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

/**
 * Para todas las rutas: si llega un token válido deja el usuario en req.user
 * (así el catálogo abierto sabe en qué espacio de datos está). Si no hay token
 * o no sirve, sigue sin usuario: requireAuth decide si eso es un error.
 */
export const attachUser = wrap(async (req, _res, next) => {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token) {
    try {
      const payload: any = jwt.verify(token, JWT_SECRET);
      req.user = await User.findById(payload.sub);
    } catch {
      req.user = null;
    }
    if (!req.user) req.authError = 'Tu sesión venció. Vuelve a ingresar.';
  }
  next();
});

/** Exige "Authorization: Bearer <token>" válido (attachUser ya buscó el usuario). */
export const requireAuth = (req, _res, next) => {
  if (req.user) return next();
  next(Object.assign(new Error(req.authError || 'Inicia sesión para continuar.'), { status: 401 }));
};

export const requireRole = (role: 'client' | 'seller') => (req, _res, next) => {
  if (req.user?.role !== role) return next(Object.assign(new Error('No tienes permiso para esta acción.'), { status: 403 }));
  next();
};
