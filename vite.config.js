import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` -> normal static site for Vercel (dist/)
// `npm run build:single` -> one self-contained HTML file (dist-single/index.html)
const single = !!process.env.SINGLE;

export default defineConfig({
  base: './',
  plugins: [react(), ...(single ? [viteSingleFile()] : [])],
  build: single ? { assetsInlineLimit: 100000000, cssCodeSplit: false } : {},
});
