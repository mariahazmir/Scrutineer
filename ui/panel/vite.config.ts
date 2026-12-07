import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Each Forge resource serves exactly one directory, so this UI builds on its own
// into ./dist with relative asset paths (research R1).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
  server: { port: 3000, strictPort: true },
});
