import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { CLIENT_ORIGINS } from './config.js';
import authRoutes from './routes/auth.js';
import businessRoutes from './routes/businesses.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import { attachUser } from './auth.js';
import { ensureSpace } from './space.js';

export const app = express();
app.disable('x-powered-by');
app.use(
  cors({
    origin: (origin, done) =>
      done(null, !origin || CLIENT_ORIGINS.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)),
  })
);
// Las fotos llegan como texto (data URL ya achicada en el teléfono).
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Quién pide (si trae sesión) y su copia de los datos lista antes de cada ruta.
app.use('/api', attachUser, ensureSpace);

app.use('/api', authRoutes); // /auth/register, /auth/login, /users/me
app.use('/api/businesses', businessRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

// Todos los errores llegan aquí y salen con un mensaje que la app puede mostrar.
app.use((err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message;
  if (err.name === 'ValidationError' || err.name === 'CastError') status = 400;
  if (err.code === 11000) {
    status = 409;
    message = 'Ya existe un registro con esos datos.';
  }
  if (err.type === 'entity.too.large') {
    status = 413;
    message = 'La foto es muy pesada. Prueba con otra.';
  }
  if (status >= 500) {
    console.error(err);
    message = 'Ocurrió un error inesperado. Intenta de nuevo.';
  }
  res.status(status).json({ error: message });
});
