import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: el build funciona en GitHub Pages, itch.io o cualquier carpeta.
  base: './',
  server: {
    // Permite importar los JSON compartidos de ../design-data
    fs: { allow: ['..'] },
  },
  build: {
    chunkSizeWarningLimit: 1200,
  },
});
