import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH nastavuje GitHub Actions workflow pro GitHub Pages:
// web se pak servíruje z podsložky /<nazev-repa>/, např. "/kytice/".
// Lokálně (npm run dev / npm run build) je BASE_PATH prázdná a základ je "/".
export default defineConfig(({ mode }) => ({
  base: loadEnv(mode, '.', 'BASE_PATH').BASE_PATH || '/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2200,
  },
}));
