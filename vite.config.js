import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The built page may load only its own files and talk only to its own address.
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";
const lockdown = { name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }] };

export default defineConfig({
  plugins: [react(), lockdown],
  build: { assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  server: { host: 'localhost', port: 5173, strictPort: true, proxy: { '/v1': 'http://127.0.0.1:8787' } },
});
