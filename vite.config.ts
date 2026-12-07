import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import {defineConfig} from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Simple CSP plugin for development
function cspPlugin() {
  return {
    name: 'csp-plugin',
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Content-Security-Policy',
          "default-src 'self'; " +
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.gstatic.com https://www.google.com https://apis.google.com; " +
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
          "font-src 'self' https://fonts.gstatic.com; " +
          "img-src 'self' data: https:; " +
          "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://*.googleapis.com https://www.gstatic.com wss://firestore.googleapis.com wss://*.googleapis.com ws://localhost:* http://localhost:* http://127.0.0.1:5002 http://127.0.0.1:8081 http://127.0.0.1:9199; " +
          "frame-src 'self' https://www.google.com https://apis.google.com; " +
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

// Netlify Functions proxy for local development
// When running `netlify dev`, it serves frontend on 8888 and proxies API to Vite on 5173
// When running `npm run dev:vite` directly, we proxy /functions to Netlify dev if available on 8888
const NETLIFY_DEV_PORT = 8888;

export default defineConfig(() => {
  return {
    plugins: [react({ include: /\.(jsx|tsx)$/ }), tailwindcss(), cspPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      port: 5173,
      allowedHosts: true as const,
      hmr: {
        protocol: 'ws',
        host: 'localhost',
        port: 5173,
        clientPort: 5173,
      },
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/functions': {
          target: `http://localhost:${NETLIFY_DEV_PORT}`,
          changeOrigin: true,
          configure: (proxy, _options) => {
            proxy.on('error', (err) => {
              console.log('[Vite Proxy] Netlify Functions proxy error (is netlify dev running?):', err.message);
            });
            proxy.on('proxyReq', (proxyReq, req) => {
              console.log('[Vite Proxy] Proxying:', req.method, req.url);
            });
          },
        },
      },
    },
    preview: {
      allowedHosts: true as const,
    },
    build: {
      // Fix minification issues on Android WebView - disable minification
      minify: false,
      target: 'es2022',
      modulePreload: {
        polyfill: true,
      },
      rollupOptions: {
        output: {
          // Disable code splitting to avoid initialization order issues
          manualChunks: undefined,
          inlineDynamicImports: true,
        },
      },
      // Reduce chunk size warnings
      chunkSizeWarningLimit: 5000,
      // Ensure proper sourcemap for debugging
      sourcemap: false,
    },
    // Optimize dependencies
    optimizeDeps: {
      include: [
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'firebase/functions',
        'react',
        'react-dom',
        'react-router-dom',
      ],
      // Force pre-bundling to avoid issues
      force: true,
    },
  };
});
