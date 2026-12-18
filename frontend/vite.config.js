import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function isLocalhostUrl(url) {
  return /^(https?:\/\/)?([a-z0-9-]+\.)?(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|::1)(:\d+)?(\/|$)/i.test(
    url
  );
}

function isValidHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const fileEnv = loadEnv(mode, process.cwd(), 'VITE_');
    const apiUrl = (process.env.VITE_API_URL ?? fileEnv.VITE_API_URL ?? '').trim();

    if (!apiUrl) {
      throw new Error(
        'Production build blocked: VITE_API_URL is not set. Configure VITE_API_URL=https://visitor-assessment.onrender.com in Vercel.'
      );
    }
    if (isLocalhostUrl(apiUrl)) {
      throw new Error(
        `Production build blocked: VITE_API_URL ("${apiUrl}") cannot point to localhost.`
      );
    }
    if (!isValidHttpUrl(apiUrl)) {
      throw new Error(
        `Production build blocked: VITE_API_URL ("${apiUrl}") must be a valid http(s) URL.`
      );
    }
  }

  return {
    plugins: [react()],
    resolve: {
      dedupe: ['react', 'react-dom']
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router-dom',
        'axios',
        'lucide-react',
        'recharts',
        'qrcode.react',
        'jspdf',
        'jspdf-autotable',
        'xlsx'
      ]
    },
    server: {
      port: 5175,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://localhost:5050',
          changeOrigin: true
        }
      }
    }
  };
});
