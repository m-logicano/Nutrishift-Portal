import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 15000,
    pool: 'threads',
  },
  resolve: {
    alias: {
      '@/auth': path.resolve(__dirname, './test/mocks/auth.ts'),
      '@': path.resolve(__dirname, './src'),
      'server-only': path.resolve(__dirname, './test/mocks/server-only.ts'),
      nodemailer: path.resolve(__dirname, './test/mocks/nodemailer.ts'),
    },
  },
});
