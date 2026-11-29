import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// Simple CSP plugin for development
function cspPlugin() {
  return {
    name: 'csp-plugin',
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Content-Security-Policy', 
          "default-src 'self'; " +
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
          "font-src 'self' https://fonts.gstatic.com; " +
          "img-src 'self' data: https:; " +
          "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://*.googleapis.com https://www.gstatic.com ws://localhost:* http://localhost:*; " +
          "frame-src 'self'; " +
          "base-uri 'self'; " +
          "form-action 'self'; " +
          "object-src 'none'"
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('X-XSS-Protection', '1; mode=block');
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), cspPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Proxy disabled - Firebase Functions emulator not used
      // proxy: {
      //   '/api': {
      //     target: 'http://127.0.0.1:5001/supervision-fund-test/us-central1',
      //     changeOrigin: true,
      //     rewrite: (path) => path.replace(/^\/api/, ''),
      //   },
      //   '/functions': {
      //     target: 'http://127.0.0.1:5001/supervision-fund-test/us-central1',
      //     changeOrigin: true,
      //     rewrite: (path) => path.replace(/^\/functions/, ''),
      //     configure: (proxy, _options) => {
      //       proxy.on('proxyRes', (proxyRes, _req, _res) => {
      //         proxyRes.headers['access-control-allow-origin'] = '*';
      //         proxyRes.headers['access-control-allow-methods'] = 'GET,POST,PUT,DELETE,OPTIONS';
      //         proxyRes.headers['access-control-allow-headers'] = 'Content-Type,Authorization';
      //       });
      //     },
      //   },
      // },
    },
    preview: {
      allowedHosts: true as const,
    },
  };
});
