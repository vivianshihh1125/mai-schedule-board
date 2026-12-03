import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// @ts-expect-error local ESM plugin without types
import { scheduleApiPlugin } from './server/viteApiPlugin.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), scheduleApiPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
})
