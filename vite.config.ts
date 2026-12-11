import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En local : base = '/'
// Sur GitHub Pages (workflow) : VITE_BASE_PATH=/NOM_DU_REPO/
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  plugins: [react()],
  base,
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});