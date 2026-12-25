import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.BASE_PATH || '/enru2jp/',
  plugins: [react()],
  // Keep the large, rarely changed starter material cacheable across UI updates.
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/n5/')) return 'foundations'
        },
      },
    },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
})
