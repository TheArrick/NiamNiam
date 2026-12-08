// npm run seed              → datos de ejemplo en el espacio '' (cuentas sin copia propia)
// npm run seed -- limpiar   → borra TODAS las copias de los visitantes; cada uno
//                             recibe una nueva la próxima vez que abra la app
// Las copias de cada visitante se crean solas (ver space.ts): no hace falta
// correr esto antes de cada prueba.
import mongoose from 'mongoose';
import { MONGODB_URI } from '../config.js';
import { DEMO_EMAILS, DEMO_PASSWORD, seedSpace } from '../demo/seed.js';
import { cleanupSpaces, migrateSpaces } from '../space.js';

async function main() {
  const arg = String(process.argv[2] || '').trim().toLowerCase();
  if (arg && arg !== 'limpiar') {
    console.error(`✗ Opción desconocida: "${arg}". Usa "limpiar" o nada.`);
    process.exit(1);
  }

  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 12000 });
  console.log('✓ Conectado a MongoDB');
  await migrateSpaces();

  if (arg === 'limpiar') {
    const removed = await cleanupSpaces(0);
    console.log(`✓ Borradas ${removed} copias de visitantes.`);
  } else {
    const result = await seedSpace('');
    console.log(`✓ Seed listo: ${result.businesses} negocios, ${result.products} productos, ${result.orders} pedidos`);
    console.log(`  Cliente:  ${DEMO_EMAILS.client} / ${DEMO_PASSWORD}`);
    console.log(`  Vendedor: ${DEMO_EMAILS.seller} / ${DEMO_PASSWORD}`);
  }

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error('\n✗ Error al sembrar la base de datos.');
  console.error(error.message);
  if (String(MONGODB_URI).includes('USUARIO')) {
    console.error('\n  server/.env todavía tiene el marcador USUARIO/PASSWORD de Atlas.');
    console.error(
      '  Pega tu cadena real o usa mongod local: MONGODB_URI=mongodb://127.0.0.1:27017/namnam npm run seed\n'
    );
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
