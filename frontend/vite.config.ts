import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

import { GRAPHQL_PATH, parseBackendUrl } from './src/config/backend-url.ts';

const root = fileURLToPath(new URL('./', import.meta.url));

function localBrandAssets(): Plugin {
  const iconPath = '/__financy-brand/Logo_Icon.png';
  const files = new Map([
    [
      '/__financy-brand/Logo.png',
      new URL('../docs/references/figma/Logo.png', import.meta.url),
    ],
    [
      iconPath,
      new URL('../docs/references/figma/Logo_Icon.png', import.meta.url),
    ],
  ]);

  return {
    name: 'financy-local-brand-assets',
    transformIndexHtml(_html, { server }) {
      return [
        {
          tag: 'link',
          attrs: server
            ? { rel: 'icon', type: 'image/png', href: iconPath }
            : { rel: 'icon', href: 'data:,' },
        },
      ];
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = request.url ?? '';
        if (!path.startsWith('/__financy-brand/')) {
          next();
          return;
        }

        const file = files.get(path);
        if (!file || (request.method !== 'GET' && request.method !== 'HEAD')) {
          response.writeHead(file ? 405 : 404).end();
          return;
        }

        const image = await readFile(file).catch(() => undefined);
        if (!image) {
          response.writeHead(404).end();
          return;
        }

        response
          .writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': image.length,
            'Cache-Control': 'no-store',
          })
          .end(request.method === 'HEAD' ? undefined : image);
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const endpoint =
    command === 'serve' && mode !== 'test'
      ? parseBackendUrl(loadEnv(mode, root, 'VITE_').VITE_BACKEND_URL)
      : undefined;

  const localServer = {
    host: 'localhost',
    port: 5173,
    strictPort: true,
    proxy: endpoint
      ? {
          [`^${GRAPHQL_PATH}$`]: {
            target: endpoint.origin,
            changeOrigin: true,
          },
        }
      : undefined,
  };

  return {
    root,
    plugins: [react(), tailwindcss(), localBrandAssets()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { ...localServer, fs: { allow: [root] } },
    preview: localServer,
    test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] },
  };
});
