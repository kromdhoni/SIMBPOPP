import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // Pustaka berat dipisah agar cache browser tetap efektif saat deploy baru.
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react/jsx-runtime'],
          icons: ['lucide-react'],
          firebase: ['firebase/app', 'firebase/auth'],
        },
      },
    },
  },
})
