import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from a subfolder of an existing GitHub Pages site, so every asset URL must be base-relative.
export default defineConfig({
  base: '/scoutbook-mail-merge/',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: true },
});
