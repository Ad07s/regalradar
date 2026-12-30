/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Im Entwicklungsmodus leitet Vite alle /api-Aufrufe an das Backend weiter.
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'node',
  },
});
