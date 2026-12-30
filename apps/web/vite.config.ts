/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // Die Live-Demo soll in jedem Unterordner laufen, z. B. unter github.io/regalradar/
  base: mode === 'demo' ? './' : '/',
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  // PGlite lädt seine WebAssembly-Dateien selbst nach
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  server: {
    port: 5173,
    // Im Entwicklungsmodus leitet Vite alle /api-Aufrufe an das Backend weiter.
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'node',
  },
}));
