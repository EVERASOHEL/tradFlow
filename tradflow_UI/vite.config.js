import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            const normalizedId = id.replace(/\\/g, '/');
            if (
              normalizedId.includes('/react/') ||
              normalizedId.includes('/react-dom/') ||
              normalizedId.includes('/react-router/') ||
              normalizedId.includes('/react-router-dom/')
            ) {
              return 'vendor-react';
            }
            if (normalizedId.includes('redux') || normalizedId.includes('@reduxjs')) {
              return 'vendor-redux';
            }
            if (
              normalizedId.includes('react-hook-form') ||
              normalizedId.includes('@hookform') ||
              normalizedId.includes('/zod/')
            ) {
              return 'vendor-form';
            }
            if (normalizedId.includes('/three/')) {
              return 'vendor-three';
            }
            return 'vendor-libs';
          }
        },
      },
    },
  },
})
