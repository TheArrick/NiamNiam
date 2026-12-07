import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE: ruta donde se publica el cliente. En GitHub Pages de un repositorio
// es "/<nombre-del-repo>/" (por ejemplo "/NiamNiam/"); en local queda "/".
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': process.env.VITE_API_URL || 'http://localhost:4000',
    },
  },
});
