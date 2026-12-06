import {resolve} from 'node:path';
import {defineConfig} from 'vite';

// Three pages: the rebuilt village (index.html, the front page since 21 Oct 2026), the original app (classic.html)
// and the dream coast (coast.html, Dec 2026).
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        classic: resolve(import.meta.dirname, 'classic.html'),
        coast: resolve(import.meta.dirname, 'coast.html'),
      },
    },
  },
});
