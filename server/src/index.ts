import mongoose from 'mongoose';
import { app } from './app.js';
import { CLIENT_ORIGINS, MONGODB_URI, PORT } from './config.js';

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 12000 });
  console.log('✓ Conectado a MongoDB');
} catch (error: any) {
  console.error('✗ No se pudo conectar a MongoDB:', error.message);
  console.error(`  URI: ${MONGODB_URI.replace(/\/\/[^@]+@/, '//***@')}`);
  console.error('  Revisa MONGODB_URI en server/.env (y en Atlas, Network Access).');
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`✓ API Ñam Ñam en http://localhost:${PORT}/api`);
  console.log(`  Orígenes permitidos: ${CLIENT_ORIGINS.join(', ')}`);
});
