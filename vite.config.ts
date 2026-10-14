import { apiDevPlugin } from './server/api/devMiddleware.js';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { libraryReaderDevPlugin } from './server/library/devMiddleware.js';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), apiDevPlugin(loadEnv(mode, process.cwd(), 'VITE_')), libraryReaderDevPlugin(loadEnv(mode, process.cwd(), 'VITE_'))],
}));
