import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = (env.VITE_API_URL || '').trim().replace(/\/+$/, '');

  const proxyConfig = apiProxyTarget
    ? {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      }
    : undefined;

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: false,
      proxy: proxyConfig,
    },
    preview: {
      port: 5173,
      strictPort: false,
      proxy: proxyConfig,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('recharts')) return 'recharts-vendor';
            if (id.includes('d3-') || id.includes('victory-vendor') || id.includes('lodash')) {
              return 'charts-utils';
            }
            return undefined;
          },
        },
      },
    },
  };
});
