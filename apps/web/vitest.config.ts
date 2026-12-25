import path from 'path';
import react from '@vitejs/plugin-react';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vitest/config';

// Kept separate from vite.config.ts: tests don't need the router codegen or Tailwind plugins.
export default defineConfig({
  plugins: [paraglideVitePlugin({ project: './project.inlang' }), react()],
  resolve: {
    alias: {
      '@test': path.resolve(import.meta.dirname, './test'),
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['test/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['./test/setup.ts'],
    // A fixed zone ahead of UTC (Madagascar, UTC+3) makes local-vs-UTC date bugs reproducible anywhere.
    env: { VITE_API_URL: 'http://api.test', TZ: 'Indian/Antananarivo' },
    // Workspace packages ship raw TS, so Vitest must transform them (same as apps/api).
    server: { deps: { inline: [/@compta\//] } },
  },
});
