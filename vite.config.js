import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/n8n/notify': {
        target: 'http://localhost:5678',
        changeOrigin: true,
        rewrite: () => '/webhook-test/localpro-listing-submit',
      },
    },
  },
})
