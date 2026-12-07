import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API is `progress-bot serve` (default port 8787).
const api = process.env.HUB_API ?? 'http://127.0.0.1:8787'

export default defineConfig({
  plugins: [react()],
  server: { port: 5174, proxy: { '/api': { target: api, changeOrigin: true } } },
})
