import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';
import renderer from 'vite-plugin-electron-renderer';
import { resolve } from 'path';

const alias = {
  '@core': resolve(__dirname, 'src/core'),
  '@ui': resolve(__dirname, 'src/ui'),
  '@ipc': resolve(__dirname, 'src/ipc'),
  '@config': resolve(__dirname, 'src/config'),
};

export default defineConfig({
  plugins: [
    react(),
    electron([
      {
        // Main process entry
        entry: 'src/main/index.ts',
        onstart(options) {
          options.startup();
        },
        vite: {
          resolve: { alias },
          build: {
            outDir: 'dist-electron/main',
            rollupOptions: {
              // dugite locates its bundled git binary relative to its own
              // files, so it must stay in node_modules, not be bundled.
              external: ['electron', 'dugite'],
            },
          },
        },
      },
      {
        // IPC preload (renderer-accessible bridge)
        entry: 'src/ipc/index.ts',
        onstart(options) {
          options.reload();
        },
        vite: {
          resolve: { alias },
          build: {
            outDir: 'dist-electron/ipc',
            rollupOptions: {
              external: ['electron'],
            },
          },
        },
      },
    ]),
    renderer(),
  ],
  resolve: {
    alias,
  },
  build: {
    outDir: 'dist',
  },
});
