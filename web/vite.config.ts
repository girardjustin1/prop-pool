/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { liveSync } from './live-server.ts';

export default defineConfig({
  // liveSync: the prototype's shared, pushed card state across phones and tabs (dev server only).
  plugins: [react(), liveSync()],
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
