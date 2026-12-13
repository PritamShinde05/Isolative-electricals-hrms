import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type ProxyOptions} from 'vite';

export default defineConfig(() => {
  const proxyTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:8080';
  let cachedBackendCheck: { checkedAt: number; online: boolean } | null = null;
  let probeInFlight: Promise<boolean> | null = null;

  async function isSpringBootReachable(): Promise<boolean> {
    const now = Date.now();
    if (cachedBackendCheck && now - cachedBackendCheck.checkedAt < 2500) {
      return cachedBackendCheck.online;
    }
    if (probeInFlight) {
      return probeInFlight;
    }
    probeInFlight = (async () => {
      try {
        const response = await fetch(`${proxyTarget}/api/setup/status?__vite_probe=1`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'x-vite-proxy-hop': '1',
          },
          signal: AbortSignal.timeout(800),
        });
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok || !contentType.includes('application/json')) {
          cachedBackendCheck = { checkedAt: Date.now(), online: false };
          return false;
        }
        const payload = (await response.json()) as { success?: boolean; data?: { initialized?: boolean } };
        const online = payload?.success === true && typeof payload?.data?.initialized === 'boolean';
        cachedBackendCheck = { checkedAt: Date.now(), online };
        return online;
      } catch {
        cachedBackendCheck = { checkedAt: Date.now(), online: false };
        return false;
      } finally {
        probeInFlight = null;
      }
    })();
    return probeInFlight;
  }

  const apiProxy: Record<string, ProxyOptions> = {
    '/api': {
      target: proxyTarget,
      changeOrigin: true,
      bypass: async (req, res) => {
        if (req.url?.includes('__vite_probe=1') || req.headers['x-vite-proxy-hop']) {
          if (res) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Proxy loop prevented.' }));
            return req.url || '/';
          }
          return false;
        }

        const online = await isSpringBootReachable();
        if (online) {
          return undefined;
        }

        if (!res) {
          return false;
        }

        const pathOnly = (req.url || '').split('?')[0];
        if (pathOnly === '/api/setup/status') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: false,
              message:
                'Backend server unreachable. Ensure the Java Spring Boot API and MySQL 8 database are running on port 8080.',
              data: {
                initialized: true,
                companyName: 'Isolative Electrical Pvt. Ltd.',
                timezone: 'Asia/Kolkata',
                backendReachable: false,
              },
              timestamp: new Date().toISOString(),
            })
          );
          return req.url || '/';
        }

        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: false,
            message:
              'Backend server unreachable. Ensure the Java Spring Boot API and MySQL 8 database are running on port 8080.',
          })
        );
        return req.url || '/';
      },
    },
  };

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: apiProxy,
    },
    preview: {
      proxy: apiProxy,
    },
  };
});
