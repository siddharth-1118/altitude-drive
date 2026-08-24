import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { app } from './server';

export default defineConfig(() => {
  const driveDir = __dirname;
  const rootDir = path.resolve(driveDir, '..');

  return {
    root: driveDir,
    cacheDir: path.join(rootDir, 'node_modules/.vite-drive'),
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'express-drive-api',
        configureServer(server) {
          server.middlewares.use(app);
        },
      },
    ],
    optimizeDeps: {
      force: true,
    },
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: path.join(rootDir, 'dist'),
      emptyOutDir: false,
      rollupOptions: {
        input: path.resolve(driveDir, 'index.html'),
      },
    },
    server: {
      port: 3002,
      strictPort: true,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
