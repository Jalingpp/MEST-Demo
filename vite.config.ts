import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pathResolve = (p: string) => resolve(__dirname, p);

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': pathResolve('src') } },
  server: {
    port: 5173,
    proxy: {
      // Proxy backend API to local demo server to avoid CORS/mixed-content
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
        secure: false,
      },
      // Proxy image fetches via backend /img
      '/img': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: { port: 5173 }
});
