import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const pocketbaseUrl = process.env.POCKETBASE_URL ?? 'http://127.0.0.1:8090'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  server: {
    proxy: { '/api': pocketbaseUrl, '/_': pocketbaseUrl },
  },
  build: { outDir: '../server/pb_public', emptyOutDir: true },
})
