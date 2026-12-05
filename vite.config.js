import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Content-Security-Policy is injected for production builds only
// (dev server needs inline scripts for HMR).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https: file:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com https://*.google.com",
  "frame-src https://*.firebaseapp.com https://*.google.com",
].join('; ');

const injectCsp = () => ({
  name: 'garageflow-inject-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<!--CSP-->',
      `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`
    ),
});

export default defineConfig({
  base: './',
  plugins: [react(), injectCsp()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: { port: 5173, strictPort: true },
});
