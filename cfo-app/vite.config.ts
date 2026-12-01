import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  // Dev only: the Brief issue lists live on the site (same origin on staging.virtuse.com).
  server: { port: 5181, proxy: { '/news': { target: 'https://staging.virtuse.com', changeOrigin: true }, '/pulse.json': { target: 'https://virtuse-newsletter.virtuse-ai.workers.dev', changeOrigin: true } } },
})
