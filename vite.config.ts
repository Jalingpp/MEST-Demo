import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pathResolve = (p: string) => resolve(__dirname, p);

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': pathResolve('src') } },
  server: { port: 5173 },
  preview: { port: 5173 }
});
