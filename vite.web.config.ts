import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  server: {
    open: '/index.web.html',
  },
  resolve: {
    alias: {
      'react-native': 'react-native-web',
      'react-native-safe-area-context': path.resolve(
        __dirname,
        'src/shared/shims/safeAreaContext.web.tsx',
      ),
    },
  },
  define: {
    __DEV__: true,
  },
});
