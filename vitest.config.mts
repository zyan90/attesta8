import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    css: false,
    // the product chain; mock-mode tests set NEXT_PUBLIC_API_MOCK themselves
    env: { NEXT_PUBLIC_CHAIN: 'robinhood', NEXT_PUBLIC_API_BASE: 'https://api.example.test' },
  },
});
