import mongoose from 'mongoose';
import { app } from './app.js';
import { CLIENT_ORIGINS, IS_PROD, MONGODB_URI, PORT } from './config.js';
import { migrateSpaces } from './space.js';

// En producción no se arranca con valores de desarrollo.
if (IS_PROD) {
  const missing = ['MONGODB_URI', 'JWT_SECRET', 'CLIENT_ORIGIN'].filter((name) => !process.env[name]);
  if (missing.length) {
    console.error(`✗ Faltan variables de entorno para producción: ${missing.join(', ')} (defínelas en Render).`);
    process.exit(1);
  }
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 12000 });
  console.log('✓ Conectado a MongoDB');
  await migrateSpaces();
} catch (error: any) {
  console.error('✗ No se pudo conectar a MongoDB:', error.message);
  console.error(`  URI: ${MONGODB_URI.replace(/\/\/[^@]+@/, '//***@')}`);
  console.error('  Revisa MONGODB_URI en server/.env (y en Atlas, Network Access).');
  process.exit(1);
}

const server = app.listen(PORT, () => {
  console.log(`✓ API Ñam Ñam escuchando en el puerto ${PORT} (/api)`);
  console.log(`  Orígenes permitidos: ${CLIENT_ORIGINS.join(', ')}`);
});

const shutdown = async () => {
  server.close();
  await mongoose.disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
