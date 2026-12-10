import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = process.env.API_URL || 'http://127.0.0.1:4000';

// The preview proxy reaches the dev server through a rotating sandbox hostname.
// Vite >= 6.1 appends __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS to allowedHosts on its own;
// we also read it here so the value survives even if that automatic step changes.
const extraHosts = (process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS || '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: extraHosts.length ? ['localhost', '127.0.0.1', ...extraHosts] : undefined,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: false },
    },
    watch: { usePolling: true, interval: 400 },
  },
});
