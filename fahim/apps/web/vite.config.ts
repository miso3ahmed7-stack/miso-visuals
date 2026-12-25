import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// scripts/dev.mjs passes the ports. Only they reach this file, never a secret.
const api = `http://127.0.0.1:${process.env.API_PORT ?? 4000}`;

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: Number(process.env.WEB_PORT ?? 5173), strictPort: true, proxy: { '/api': api } },
});
