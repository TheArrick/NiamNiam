import 'dotenv/config';

// Las fechas y horas de los pedidos son las de Bolivia, aunque el servidor corra en otro país.
process.env.TZ = process.env.TZ || 'America/La_Paz';

export const IS_PROD = process.env.NODE_ENV === 'production';
export const PORT = Number(process.env.PORT || 4000);
export const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/namnam';
export const JWT_SECRET = process.env.JWT_SECRET || 'namnam-dev-secret-change-me';
export const JWT_EXPIRES = process.env.JWT_EXPIRES || '30d';

// Orígenes permitidos por CORS, separados por coma (solo protocolo + dominio).
export const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const RUBROS = ['Repostería', 'Panadería', 'Cafetería', 'Heladería', 'Comida rápida', 'Restaurante', 'Otro'];
