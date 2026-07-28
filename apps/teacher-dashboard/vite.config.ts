import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Set VITE_DEV_HOST=0.0.0.0 (via `make share` / `./scripts/dev.sh share`) to let
    // other devices on the same network reach the dashboard for pilot feedback.
    host: process.env.VITE_DEV_HOST || '127.0.0.1',
    port: 5173
  }
});
